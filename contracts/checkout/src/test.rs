#![cfg(test)]
extern crate std;

use super::*;
use soroban_sdk::{
    contract, contractimpl, testutils::Address as _, token::StellarAssetClient, Address, Bytes,
    Env, String,
};

// ---------- a stand-in for Circle's CctpForwarder ----------
// Mints (amount - feeExecuted) × 10 USDC to the recipient it was set up with,
// and refuses a message it has already seen (like MessageTransmitter does).

#[contracttype]
enum MockKey {
    Usdc,
    To,
    Seen(Bytes),
}

#[contract]
pub struct MockForwarder;

#[contractimpl]
impl MockForwarder {
    pub fn __constructor(env: Env, usdc: Address) {
        env.storage().instance().set(&MockKey::Usdc, &usdc);
    }
    pub fn set_to(env: Env, to: Address) {
        env.storage().instance().set(&MockKey::To, &to);
    }
    pub fn mint_and_forward(env: Env, message: Bytes, _attestation: Bytes) {
        let seen = MockKey::Seen(message.clone());
        if env.storage().instance().has(&seen) {
            panic!("nonce used");
        }
        env.storage().instance().set(&seen, &true);
        let usdc: Address = env.storage().instance().get(&MockKey::Usdc).unwrap();
        let to: Address = env.storage().instance().get(&MockKey::To).unwrap();
        let amount = read_u128(&message, 148 + 68) as i128;
        let fee = read_u128(&message, 148 + 164) as i128;
        StellarAssetClient::new(&env, &usdc).mint(&to, &((amount - fee) * 10));
    }
}

fn read_u128(b: &Bytes, at: u32) -> u128 {
    let mut v: u128 = 0;
    for i in 16..32 {
        v = (v << 8) | b.get(at + i).unwrap() as u128;
    }
    v
}

// ---------- helpers ----------

const USDC: i128 = 10_000_000; // 1 USDC in 7 decimals

struct T<'a> {
    env: Env,
    rillo: RilloClient<'a>,
    rillo_id: Address,
    usdc: token::Client<'a>,
    usdc_admin: StellarAssetClient<'a>,
    fwd: MockForwarderClient<'a>,
    treasury: Address,
}

fn setup<'a>() -> T<'a> {
    let env = Env::default();
    env.mock_all_auths_allowing_non_root_auth();
    let issuer = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(issuer);
    sac.issuer()
        .set_flag(soroban_sdk::testutils::IssuerFlags::RevocableFlag);
    let usdc_id = sac.address();
    let fwd_id = env.register(MockForwarder, (usdc_id.clone(),));
    let admin = Address::generate(&env);
    let treasury = Address::generate(&env);
    let rillo_id = env.register(
        Rillo,
        (
            admin,
            treasury.clone(),
            usdc_id.clone(),
            fwd_id.clone(),
            75u32,
            2_500u32,
        ),
    );
    let fwd = MockForwarderClient::new(&env, &fwd_id);
    fwd.set_to(&rillo_id);
    T {
        rillo: RilloClient::new(&env, &rillo_id),
        rillo_id,
        usdc: token::Client::new(&env, &usdc_id),
        usdc_admin: StellarAssetClient::new(&env, &usdc_id),
        fwd,
        treasury,
        env,
    }
}

fn s(env: &Env, v: &str) -> String {
    String::from_str(env, v)
}

/// A CCTP V2 burn message bound for Stellar with the forwarder hook.
fn message(
    env: &Env,
    source: u32,
    recipient: &Address,
    link_id: u64,
    amount6: u128,
    fee6: u128,
    nonce: u8,
) -> Bytes {
    let mut b = [0u8; 376 + 32 + 56 + 8];
    b[4..8].copy_from_slice(&source.to_be_bytes());
    b[8..12].copy_from_slice(&27u32.to_be_bytes());
    b[12] = nonce;
    b[148 + 68 + 16..148 + 68 + 32].copy_from_slice(&amount6.to_be_bytes());
    b[148 + 164 + 16..148 + 164 + 32].copy_from_slice(&fee6.to_be_bytes());
    let h = 376;
    b[h + 28..h + 32].copy_from_slice(&56u32.to_be_bytes());
    let mut strkey = [0u8; 56];
    recipient.to_string().copy_into_slice(&mut strkey);
    b[h + 32..h + 88].copy_from_slice(&strkey);
    b[h + 88..h + 96].copy_from_slice(&link_id.to_be_bytes());
    Bytes::from_slice(env, &b)
}

fn seller_with_link(t: &T, kind: u32, price: i128, referrer: Option<Address>) -> (Address, u64) {
    let seller = Address::generate(&t.env);
    t.rillo.register(&seller, &s(&t.env, "ada-shop"), &referrer);
    let id = t.rillo.create_link(
        &seller,
        &kind,
        &s(&t.env, "Logo design"),
        &s(&t.env, ""),
        &price,
    );
    (seller, id)
}

// ---------- tests ----------

#[test]
fn pay_on_stellar_splits_and_keeps_nothing() {
    let t = setup();
    let (seller, id) = seller_with_link(&t, KIND_FIXED, 100 * USDC, None);
    let buyer = Address::generate(&t.env);
    t.usdc_admin.mint(&buyer, &(100 * USDC));

    t.rillo.pay(&buyer, &id, &(100 * USDC));

    assert_eq!(t.usdc.balance(&seller), 99_2500000); // 99.25
    assert_eq!(t.usdc.balance(&t.treasury), 7500000); // 0.75
    assert_eq!(t.usdc.balance(&t.rillo_id), 0);
    let l = t.rillo.link(&id);
    assert_eq!((l.paid_count, l.total, l.active), (1, 100 * USDC, true));
    assert_eq!(t.rillo.seller(&seller).unwrap().sales, 100 * USDC);
}

#[test]
fn referrer_gets_a_quarter_of_the_fee_in_the_same_call() {
    let t = setup();
    let friend = Address::generate(&t.env);
    let (seller, id) = seller_with_link(&t, KIND_FIXED, 100 * USDC, Some(friend.clone()));
    let buyer = Address::generate(&t.env);
    t.usdc_admin.mint(&buyer, &(100 * USDC));

    t.rillo.pay(&buyer, &id, &(100 * USDC));

    assert_eq!(t.usdc.balance(&seller), 99_2500000);
    assert_eq!(t.usdc.balance(&friend), 1875000); // 0.1875
    assert_eq!(t.usdc.balance(&t.treasury), 5625000); // 0.5625
    assert_eq!(t.usdc.balance(&t.rillo_id), 0);
    let r = t.rillo.referrals(&friend);
    assert_eq!((r.sellers, r.earned), (1, 1875000));
}

#[test]
fn a_referrer_who_cannot_receive_never_blocks_the_sale() {
    let t = setup();
    let friend = Address::generate(&t.env);
    let (seller, id) = seller_with_link(&t, KIND_FIXED, 100 * USDC, Some(friend.clone()));
    t.usdc_admin.set_authorized(&friend, &false); // the referrer's USDC is frozen
    let buyer = Address::generate(&t.env);
    t.usdc_admin.mint(&buyer, &(100 * USDC));

    t.rillo.pay(&buyer, &id, &(100 * USDC));

    assert_eq!(t.usdc.balance(&seller), 99_2500000);
    assert_eq!(t.usdc.balance(&friend), 0);
    assert_eq!(t.usdc.balance(&t.treasury), 7500000); // the full fee
    assert_eq!(t.usdc.balance(&t.rillo_id), 0);
    assert_eq!(t.rillo.referrals(&friend).earned, 0);
}

#[test]
fn settle_from_base_splits_in_the_same_call() {
    let t = setup();
    let (seller, id) = seller_with_link(&t, KIND_INVOICE, 50 * USDC, None);
    // 50.01 USDC burned on Base, 0.01 fast-transfer fee taken by Circle.
    let msg = message(&t.env, 6, &t.rillo_id, id, 50_010_000, 10_000, 1);

    t.rillo.settle_cctp(&msg, &Bytes::new(&t.env));

    assert_eq!(t.usdc.balance(&seller), 49_6250000); // 50 - 0.375
    assert_eq!(t.usdc.balance(&t.treasury), 3750000);
    assert_eq!(t.usdc.balance(&t.rillo_id), 0);
    let l = t.rillo.link(&id);
    assert!(!l.active, "a paid invoice closes");
}

#[test]
fn settle_refuses_a_message_not_addressed_to_rillo() {
    let t = setup();
    let (_seller, id) = seller_with_link(&t, KIND_FIXED, USDC, None);
    let someone = Address::generate(&t.env);
    let msg = message(&t.env, 6, &someone, id, 1_000_000, 0, 1);
    let r = t.rillo.try_settle_cctp(&msg, &Bytes::new(&t.env));
    assert_eq!(r, Err(Ok(e(Error::NotForRillo))));
}

#[test]
fn settle_refuses_a_message_for_another_chain() {
    let t = setup();
    let (_seller, id) = seller_with_link(&t, KIND_FIXED, USDC, None);
    let mut raw = [0u8; 472];
    message(&t.env, 6, &t.rillo_id, id, 1_000_000, 0, 1).copy_into_slice(&mut raw);
    raw[8..12].copy_from_slice(&6u32.to_be_bytes()); // destination Base, not Stellar
    let r = t
        .rillo
        .try_settle_cctp(&Bytes::from_slice(&t.env, &raw), &Bytes::new(&t.env));
    assert_eq!(r, Err(Ok(e(Error::BadMessage))));
}

#[test]
fn a_message_cannot_be_settled_twice() {
    let t = setup();
    let (_seller, id) = seller_with_link(&t, KIND_FIXED, USDC, None);
    let msg = message(&t.env, 0, &t.rillo_id, id, 1_000_000, 0, 7);
    t.rillo.settle_cctp(&msg, &Bytes::new(&t.env));
    assert!(t.rillo.try_settle_cctp(&msg, &Bytes::new(&t.env)).is_err());
}

#[test]
fn money_from_another_chain_still_reaches_a_closed_link_seller() {
    let t = setup();
    let (seller, id) = seller_with_link(&t, KIND_FIXED, USDC, None);
    t.rillo.set_active(&id, &false);
    let msg = message(&t.env, 6, &t.rillo_id, id, 1_000_000, 0, 2);
    t.rillo.settle_cctp(&msg, &Bytes::new(&t.env));
    assert_eq!(t.usdc.balance(&seller), 9925000);
    assert_eq!(t.usdc.balance(&t.rillo_id), 0);
}

#[test]
fn fixed_links_need_the_exact_price_and_invoices_close() {
    let t = setup();
    let (_seller, id) = seller_with_link(&t, KIND_INVOICE, 10 * USDC, None);
    let buyer = Address::generate(&t.env);
    t.usdc_admin.mint(&buyer, &(30 * USDC));
    assert_eq!(
        t.rillo.try_pay(&buyer, &id, &(9 * USDC)),
        Err(Ok(e(Error::WrongAmount)))
    );
    t.rillo.pay(&buyer, &id, &(10 * USDC));
    assert_eq!(
        t.rillo.try_pay(&buyer, &id, &(10 * USDC)),
        Err(Ok(e(Error::LinkClosed)))
    );
}

#[test]
fn open_links_take_any_amount_above_the_minimum() {
    let t = setup();
    let (seller, id) = seller_with_link(&t, KIND_OPEN, 2 * USDC, None);
    let buyer = Address::generate(&t.env);
    t.usdc_admin.mint(&buyer, &(10 * USDC));
    assert_eq!(
        t.rillo.try_pay(&buyer, &id, &USDC),
        Err(Ok(e(Error::WrongAmount)))
    );
    t.rillo.pay(&buyer, &id, &(5 * USDC));
    assert_eq!(t.usdc.balance(&seller), 4_9625000);
}

#[test]
fn fees_are_capped_in_code() {
    let t = setup();
    assert_eq!(t.rillo.try_set_fee(&201, &0), Err(Ok(e(Error::FeeTooHigh))));
    assert_eq!(
        t.rillo.try_set_fee(&100, &5_001),
        Err(Ok(e(Error::FeeTooHigh)))
    );
    t.rillo.set_fee(&50, &5_000);
    assert_eq!(t.rillo.config().fee_bps, 50);
}

#[test]
fn handles_are_unique_and_validated() {
    let t = setup();
    let a = Address::generate(&t.env);
    let b = Address::generate(&t.env);
    t.rillo.register(&a, &s(&t.env, "kemi"), &None);
    assert_eq!(
        t.rillo.try_register(&b, &s(&t.env, "kemi"), &None),
        Err(Ok(e(Error::HandleTaken)))
    );
    assert_eq!(
        t.rillo.try_register(&b, &s(&t.env, "Bad Handle"), &None),
        Err(Ok(e(Error::BadHandle)))
    );
    assert_eq!(
        t.rillo.try_register(&b, &s(&t.env, "ab"), &None),
        Err(Ok(e(Error::BadHandle)))
    );
    assert_eq!(
        t.rillo
            .try_register(&b, &s(&t.env, "bob"), &Some(b.clone())),
        Err(Ok(e(Error::SelfReferral)))
    );
    assert_eq!(t.rillo.by_handle(&s(&t.env, "kemi")), Some(a.clone()));
    // Renaming frees the old handle.
    t.rillo.register(&a, &s(&t.env, "kemi-studio"), &None);
    assert_eq!(t.rillo.by_handle(&s(&t.env, "kemi")), None);
}

#[test]
fn only_sellers_can_create_links_and_storefront_lists_them() {
    let t = setup();
    let stranger = Address::generate(&t.env);
    let r = t.rillo.try_create_link(
        &stranger,
        &KIND_FIXED,
        &s(&t.env, "x"),
        &s(&t.env, ""),
        &USDC,
    );
    assert_eq!(r, Err(Ok(e(Error::NotOwner))));
    let (seller, _) = seller_with_link(&t, KIND_FIXED, USDC, None);
    t.rillo.create_link(
        &seller,
        &KIND_OPEN,
        &s(&t.env, "Tip jar"),
        &s(&t.env, "Thanks!"),
        &0,
    );
    assert_eq!(t.rillo.links_of(&seller).len(), 2);
    assert_eq!(t.rillo.link_count(), 2);
}

#[test]
fn stranded_money_can_only_go_to_a_link_seller() {
    let t = setup();
    let (seller, id) = seller_with_link(&t, KIND_FIXED, USDC, None);
    // Someone calls the forwarder directly: USDC lands in Rillo unsplit.
    let msg = message(&t.env, 6, &t.rillo_id, id, 1_000_000, 0, 9);
    t.fwd.mint_and_forward(&msg, &Bytes::new(&t.env));
    assert_eq!(t.usdc.balance(&t.rillo_id), USDC);
    t.rillo.resolve_stranded(&id, &USDC);
    assert_eq!(t.usdc.balance(&seller), USDC);
    assert_eq!(t.usdc.balance(&t.rillo_id), 0);
}

fn e(x: Error) -> soroban_sdk::Error {
    x.into()
}
