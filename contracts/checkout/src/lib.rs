//! Rillo checkout: payment links on Stellar that never hold the money.
//!
//! Every payment moves straight from the buyer (or from Circle's CCTP
//! forwarder) to the seller, Rillo's treasury and, when there is one, the
//! seller's referrer, inside one contract call. The contract's USDC balance is
//! zero before and after every `pay` and `settle_cctp`.
#![no_std]

mod cctp;
#[cfg(test)]
mod test;

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, token,
    vec, Address, Bytes, BytesN, Env, IntoVal, String, Symbol, Vec,
};

/// Rillo can never charge more than 2%, whoever the admin is.
pub const MAX_FEE_BPS: u32 = 200;
/// A referrer can get at most half of Rillo's fee.
pub const MAX_REF_SHARE_BPS: u32 = 5_000;
const BPS: i128 = 10_000;
const TITLE_MAX: u32 = 64;
const NOTE_MAX: u32 = 280;
const MAX_LINKS_PER_SELLER: u32 = 200;

const DAY: u32 = 17_280; // ledgers at ~5s
const TTL_MIN: u32 = 30 * DAY;
const TTL_MAX: u32 = 120 * DAY;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    FeeTooHigh = 3,
    BadHandle = 4,
    HandleTaken = 5,
    SelfReferral = 6,
    BadText = 7,
    BadAmount = 8,
    NoSuchLink = 9,
    LinkClosed = 10,
    WrongAmount = 11,
    NotOwner = 12,
    BadMessage = 13,
    NotForRillo = 14,
    NothingArrived = 15,
    TooManyLinks = 16,
    BadKind = 17,
}

/// What kind of link it is.
/// 0 = fixed price (sell many times), 1 = open amount (tips, donations, with
/// `price` as the minimum), 2 = invoice (fixed price, closes once paid).
pub const KIND_FIXED: u32 = 0;
pub const KIND_OPEN: u32 = 1;
pub const KIND_INVOICE: u32 = 2;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Config {
    pub admin: Address,
    pub treasury: Address,
    pub usdc: Address,
    pub forwarder: Address,
    pub fee_bps: u32,
    pub ref_share_bps: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Seller {
    pub handle: String,
    pub referrer: Option<Address>,
    pub sales: i128,
    pub count: u32,
    pub joined: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Link {
    pub id: u64,
    pub seller: Address,
    pub kind: u32,
    pub title: String,
    pub note: String,
    /// USDC in 7 decimals. Minimum for open links (0 = any amount).
    pub price: i128,
    pub active: bool,
    pub paid_count: u32,
    pub total: i128,
    pub created: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Referrals {
    pub sellers: u32,
    pub earned: i128,
}

#[contracttype]
#[derive(Clone)]
enum Key {
    Config,
    NextId,
    Link(u64),
    Links(Address),
    Seller(Address),
    Handle(String),
    Referrals(Address),
}

/// Emitted on every payment, from Stellar or another chain.
/// `source` is the CCTP domain the money came from: 27 = Stellar itself,
/// 0 = Ethereum, 6 = Base, 3 = Arbitrum, 5 = Solana.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Paid {
    #[topic]
    pub link_id: u64,
    #[topic]
    pub seller: Address,
    pub payer: Option<Address>,
    pub source: u32,
    pub gross: i128,
    pub fee: i128,
    pub referral: i128,
    pub net: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct LinkCreated {
    #[topic]
    pub seller: Address,
    pub link_id: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Stranded {
    #[topic]
    pub link_id: u64,
    pub amount: i128,
}

fn bump_instance(env: &Env) {
    env.storage().instance().extend_ttl(TTL_MIN, TTL_MAX);
}

fn put<V: IntoVal<Env, soroban_sdk::Val>>(env: &Env, key: &Key, val: &V) {
    env.storage().persistent().set(key, val);
    env.storage().persistent().extend_ttl(key, TTL_MIN, TTL_MAX);
}

fn config(env: &Env) -> Config {
    env.storage()
        .instance()
        .get(&Key::Config)
        .unwrap_or_else(|| panic_with_error!(env, Error::NotInitialized))
}

fn load_link(env: &Env, id: u64) -> Link {
    env.storage()
        .persistent()
        .get(&Key::Link(id))
        .unwrap_or_else(|| panic_with_error!(env, Error::NoSuchLink))
}

/// Handles: 3–20 chars of a-z, 0-9, '-' or '_'.
fn check_handle(env: &Env, handle: &String) {
    let n = handle.len();
    if !(3..=20).contains(&n) {
        panic_with_error!(env, Error::BadHandle);
    }
    let mut buf = [0u8; 20];
    handle.copy_into_slice(&mut buf[..n as usize]);
    for c in &buf[..n as usize] {
        let ok = c.is_ascii_lowercase() || c.is_ascii_digit() || *c == b'-' || *c == b'_';
        if !ok {
            panic_with_error!(env, Error::BadHandle);
        }
    }
}

fn check_text(env: &Env, s: &String, min: u32, max: u32) {
    if s.len() < min || s.len() > max {
        panic_with_error!(env, Error::BadText);
    }
}

struct Split {
    fee: i128,
    referral: i128,
    net: i128,
}

fn split(cfg: &Config, gross: i128, has_ref: bool) -> Split {
    let fee = gross * cfg.fee_bps as i128 / BPS;
    let referral = if has_ref {
        fee * cfg.ref_share_bps as i128 / BPS
    } else {
        0
    };
    Split {
        fee,
        referral,
        net: gross - fee,
    }
}

/// Sends the referral share. If the referrer can't receive USDC (no trustline,
/// frozen, removed), the share goes to the treasury instead, so a referrer can
/// never block a seller's sale. Returns what the referrer actually got.
fn pay_referral(
    usdc: &token::Client,
    from: &Address,
    referrer: &Address,
    treasury: &Address,
    amount: i128,
) -> i128 {
    if amount <= 0 {
        return 0;
    }
    match usdc.try_transfer(from, referrer, &amount) {
        Ok(Ok(())) => amount,
        _ => {
            usdc.transfer(from, treasury, &amount);
            0
        }
    }
}

#[contract]
pub struct Rillo;

#[contractimpl]
impl Rillo {
    /// One-time setup. `forwarder` is Circle's CctpForwarder on this network.
    pub fn __constructor(
        env: Env,
        admin: Address,
        treasury: Address,
        usdc: Address,
        forwarder: Address,
        fee_bps: u32,
        ref_share_bps: u32,
    ) {
        if fee_bps > MAX_FEE_BPS || ref_share_bps > MAX_REF_SHARE_BPS {
            panic_with_error!(&env, Error::FeeTooHigh);
        }
        let cfg = Config {
            admin,
            treasury,
            usdc,
            forwarder,
            fee_bps,
            ref_share_bps,
        };
        env.storage().instance().set(&Key::Config, &cfg);
        env.storage().instance().set(&Key::NextId, &1u64);
        bump_instance(&env);
    }

    // ---------- sellers ----------

    /// Join as a seller. `referrer` is fixed forever once set, so the person
    /// who brought you keeps their share of Rillo's fee on your sales.
    pub fn register(env: Env, seller: Address, handle: String, referrer: Option<Address>) {
        seller.require_auth();
        check_handle(&env, &handle);
        let st = env.storage().persistent();
        if let Some(owner) = st.get::<_, Address>(&Key::Handle(handle.clone())) {
            if owner != seller {
                panic_with_error!(&env, Error::HandleTaken);
            }
        }
        let existing: Option<Seller> = st.get(&Key::Seller(seller.clone()));
        let s = match existing {
            Some(mut s) => {
                // Changing handle: free the old one. Referrer never changes.
                if s.handle != handle {
                    st.remove(&Key::Handle(s.handle.clone()));
                    s.handle = handle.clone();
                }
                s
            }
            None => {
                if let Some(r) = &referrer {
                    if *r == seller {
                        panic_with_error!(&env, Error::SelfReferral);
                    }
                    let rk = Key::Referrals(r.clone());
                    let mut refs: Referrals = st.get(&rk).unwrap_or(Referrals {
                        sellers: 0,
                        earned: 0,
                    });
                    refs.sellers += 1;
                    put(&env, &rk, &refs);
                }
                Seller {
                    handle: handle.clone(),
                    referrer,
                    sales: 0,
                    count: 0,
                    joined: env.ledger().timestamp(),
                }
            }
        };
        put(&env, &Key::Handle(handle), &seller);
        put(&env, &Key::Seller(seller), &s);
        bump_instance(&env);
    }

    /// Create a payment link. Returns its id.
    pub fn create_link(
        env: Env,
        seller: Address,
        kind: u32,
        title: String,
        note: String,
        price: i128,
    ) -> u64 {
        seller.require_auth();
        if kind > KIND_INVOICE {
            panic_with_error!(&env, Error::BadKind);
        }
        check_text(&env, &title, 1, TITLE_MAX);
        check_text(&env, &note, 0, NOTE_MAX);
        if price < 0 || (kind != KIND_OPEN && price == 0) {
            panic_with_error!(&env, Error::BadAmount);
        }
        let st = env.storage().persistent();
        if !st.has(&Key::Seller(seller.clone())) {
            panic_with_error!(&env, Error::NotOwner);
        }
        let lk = Key::Links(seller.clone());
        let mut ids: Vec<u64> = st.get(&lk).unwrap_or(vec![&env]);
        if ids.len() >= MAX_LINKS_PER_SELLER {
            panic_with_error!(&env, Error::TooManyLinks);
        }
        let id: u64 = env.storage().instance().get(&Key::NextId).unwrap_or(1);
        env.storage().instance().set(&Key::NextId, &(id + 1));
        let link = Link {
            id,
            seller: seller.clone(),
            kind,
            title,
            note,
            price,
            active: true,
            paid_count: 0,
            total: 0,
            created: env.ledger().timestamp(),
        };
        put(&env, &Key::Link(id), &link);
        ids.push_back(id);
        put(&env, &lk, &ids);
        bump_instance(&env);
        LinkCreated {
            seller,
            link_id: id,
        }
        .publish(&env);
        id
    }

    /// Turn a link on or off. Only its seller can.
    pub fn set_active(env: Env, link_id: u64, active: bool) {
        let mut link = load_link(&env, link_id);
        link.seller.require_auth();
        link.active = active;
        put(&env, &Key::Link(link_id), &link);
    }

    // ---------- paying ----------

    /// Pay a link from a Stellar wallet. USDC goes payer → seller, treasury
    /// and referrer directly; nothing stops in this contract.
    pub fn pay(env: Env, payer: Address, link_id: u64, amount: i128) {
        payer.require_auth();
        let cfg = config(&env);
        let link = load_link(&env, link_id);
        if !link.active {
            panic_with_error!(&env, Error::LinkClosed);
        }
        let ok = match link.kind {
            KIND_OPEN => amount > 0 && amount >= link.price,
            _ => amount == link.price,
        };
        if !ok {
            panic_with_error!(&env, Error::WrongAmount);
        }
        let usdc = token::Client::new(&env, &cfg.usdc);
        let referrer = Self::referrer_of(&env, &link.seller);
        let s = split(&cfg, amount, referrer.is_some());
        usdc.transfer(&payer, &link.seller, &s.net);
        if s.fee - s.referral > 0 {
            usdc.transfer(&payer, &cfg.treasury, &(s.fee - s.referral));
        }
        let mut s = s;
        if let Some(r) = &referrer {
            s.referral = pay_referral(&usdc, &payer, r, &cfg.treasury, s.referral);
        }
        Self::record(
            &env,
            link,
            referrer,
            Some(payer),
            cctp::STELLAR_DOMAIN,
            amount,
            s,
        );
    }

    /// Finish a payment that started on another chain (Circle CCTP V2).
    /// Anyone can call it (Rillo's relayer does). The message must name this
    /// contract as the forwarder's recipient, so the money can only go to the
    /// link's seller. The minted USDC is split in this same call.
    pub fn settle_cctp(env: Env, message: Bytes, attestation: Bytes) {
        let cfg = config(&env);
        let me = env.current_contract_address();
        let parsed =
            cctp::parse(&env, &message, &me).unwrap_or_else(|e| panic_with_error!(&env, e));
        let link = load_link(&env, parsed.link_id);
        let usdc = token::Client::new(&env, &cfg.usdc);

        let before = usdc.balance(&me);
        env.invoke_contract::<()>(
            &cfg.forwarder,
            &Symbol::new(&env, "mint_and_forward"),
            vec![&env, message.into_val(&env), attestation.into_val(&env)],
        );
        let gross = usdc.balance(&me) - before;
        if gross <= 0 {
            panic_with_error!(&env, Error::NothingArrived);
        }
        // Money that already left the other chain is never refused: a closed
        // link or a short amount still pays the seller, so nothing is stuck.
        let referrer = Self::referrer_of(&env, &link.seller);
        let s = split(&cfg, gross, referrer.is_some());
        usdc.transfer(&me, &link.seller, &s.net);
        if s.fee - s.referral > 0 {
            usdc.transfer(&me, &cfg.treasury, &(s.fee - s.referral));
        }
        let mut s = s;
        if let Some(r) = &referrer {
            s.referral = pay_referral(&usdc, &me, r, &cfg.treasury, s.referral);
        }
        Self::record(&env, link, referrer, None, parsed.source_domain, gross, s);
    }

    // ---------- admin ----------

    /// Lower or raise the fee, never above the hard caps.
    pub fn set_fee(env: Env, fee_bps: u32, ref_share_bps: u32) {
        let mut cfg = config(&env);
        cfg.admin.require_auth();
        if fee_bps > MAX_FEE_BPS || ref_share_bps > MAX_REF_SHARE_BPS {
            panic_with_error!(&env, Error::FeeTooHigh);
        }
        cfg.fee_bps = fee_bps;
        cfg.ref_share_bps = ref_share_bps;
        env.storage().instance().set(&Key::Config, &cfg);
        bump_instance(&env);
    }

    /// If someone calls Circle's public forwarder directly with a Rillo
    /// message, that one payment lands in this contract without a split.
    /// The admin can send it on, but only to the seller of an existing link.
    pub fn resolve_stranded(env: Env, link_id: u64, amount: i128) {
        let cfg = config(&env);
        cfg.admin.require_auth();
        let link = load_link(&env, link_id);
        if amount <= 0 {
            panic_with_error!(&env, Error::BadAmount);
        }
        token::Client::new(&env, &cfg.usdc).transfer(
            &env.current_contract_address(),
            &link.seller,
            &amount,
        );
        Stranded { link_id, amount }.publish(&env);
    }

    pub fn upgrade(env: Env, wasm_hash: BytesN<32>) {
        config(&env).admin.require_auth();
        env.deployer()
            .update_current_contract(soroban_sdk::ContractExecutable::Wasm(wasm_hash));
    }

    // ---------- reads ----------

    pub fn config(env: Env) -> Config {
        config(&env)
    }

    pub fn link(env: Env, link_id: u64) -> Link {
        load_link(&env, link_id)
    }

    pub fn links_of(env: Env, seller: Address) -> Vec<Link> {
        let st = env.storage().persistent();
        let ids: Vec<u64> = st.get(&Key::Links(seller)).unwrap_or(vec![&env]);
        let mut out = vec![&env];
        for id in ids.iter() {
            if let Some(l) = st.get::<_, Link>(&Key::Link(id)) {
                out.push_back(l);
            }
        }
        out
    }

    pub fn seller(env: Env, seller: Address) -> Option<Seller> {
        env.storage().persistent().get(&Key::Seller(seller))
    }

    pub fn by_handle(env: Env, handle: String) -> Option<Address> {
        env.storage().persistent().get(&Key::Handle(handle))
    }

    pub fn referrals(env: Env, referrer: Address) -> Referrals {
        env.storage()
            .persistent()
            .get(&Key::Referrals(referrer))
            .unwrap_or(Referrals {
                sellers: 0,
                earned: 0,
            })
    }

    pub fn link_count(env: Env) -> u64 {
        env.storage()
            .instance()
            .get::<_, u64>(&Key::NextId)
            .unwrap_or(1)
            - 1
    }
}

impl Rillo {
    fn referrer_of(env: &Env, seller: &Address) -> Option<Address> {
        env.storage()
            .persistent()
            .get::<_, Seller>(&Key::Seller(seller.clone()))
            .and_then(|s| s.referrer)
    }

    fn record(
        env: &Env,
        mut link: Link,
        referrer: Option<Address>,
        payer: Option<Address>,
        source: u32,
        gross: i128,
        s: Split,
    ) {
        let st = env.storage().persistent();
        link.paid_count += 1;
        link.total += gross;
        if link.kind == KIND_INVOICE && gross >= link.price {
            link.active = false;
        }
        put(env, &Key::Link(link.id), &link);

        let sk = Key::Seller(link.seller.clone());
        if let Some(mut seller) = st.get::<_, Seller>(&sk) {
            seller.sales += gross;
            seller.count += 1;
            put(env, &sk, &seller);
        }
        if let Some(r) = referrer {
            let rk = Key::Referrals(r);
            let mut refs: Referrals = st.get(&rk).unwrap_or(Referrals {
                sellers: 0,
                earned: 0,
            });
            refs.earned += s.referral;
            put(env, &rk, &refs);
        }
        bump_instance(env);
        Paid {
            link_id: link.id,
            seller: link.seller,
            payer,
            source,
            gross,
            fee: s.fee,
            referral: s.referral,
            net: s.net,
        }
        .publish(env);
    }
}
