//! Reading a Circle CCTP V2 message that is headed for Stellar.
//!
//! Layout (Circle technical guide, CCTP V2):
//! header: version u32 @0, sourceDomain u32 @4, destinationDomain u32 @8,
//!         nonce @12 (32), sender @44 (32), recipient @76 (32),
//!         destinationCaller @108 (32), minFinality u32 @140,
//!         finalityExecuted u32 @144, messageBody @148
//! burn body (from @148): version u32 @0, burnToken @4, mintRecipient @36,
//!         amount u256 @68, messageSender @100, maxFee @132, feeExecuted @164,
//!         expirationBlock @196, hookData @228
//! CctpForwarder hookData: 24 zero bytes | u32 version (0) | u32 length L |
//!         recipient strkey (L bytes) | integrator payload
//!
//! Rillo's payload is the 8-byte big-endian link id.

use soroban_sdk::{Address, Bytes, Env};

use crate::Error;

pub const STELLAR_DOMAIN: u32 = 27;
const BODY: u32 = 148;
const HOOK: u32 = BODY + 228;
const STRKEY_LEN: u32 = 56;
const PAYLOAD_LEN: u32 = 8;

pub struct Parsed {
    pub source_domain: u32,
    pub link_id: u64,
}

fn u32_at(b: &Bytes, at: u32) -> u32 {
    let mut v: u32 = 0;
    for i in 0..4 {
        v = (v << 8) | b.get(at + i).unwrap_or(0) as u32;
    }
    v
}

fn u64_at(b: &Bytes, at: u32) -> u64 {
    let mut v: u64 = 0;
    for i in 0..8 {
        v = (v << 8) | b.get(at + i).unwrap_or(0) as u64;
    }
    v
}

/// Checks that the message is a Stellar-bound burn whose forwarder hook sends
/// the USDC to `me` (this contract), and returns the link id from the payload.
pub fn parse(env: &Env, message: &Bytes, me: &Address) -> Result<Parsed, Error> {
    let need = HOOK + 32 + STRKEY_LEN + PAYLOAD_LEN;
    if message.len() != need {
        return Err(Error::BadMessage);
    }
    if u32_at(message, 8) != STELLAR_DOMAIN {
        return Err(Error::BadMessage);
    }
    // Forwarder hook header: 24 zero bytes, version 0, recipient length.
    for i in 0..24 {
        if message.get(HOOK + i) != Some(0) {
            return Err(Error::BadMessage);
        }
    }
    if u32_at(message, HOOK + 24) != 0 || u32_at(message, HOOK + 28) != STRKEY_LEN {
        return Err(Error::BadMessage);
    }
    // The forward recipient must be this contract, or the split cannot happen.
    let mut mine = [0u8; 56];
    me.to_string().copy_into_slice(&mut mine);
    let start = HOOK + 32;
    if message.slice(start..start + STRKEY_LEN) != Bytes::from_slice(env, &mine) {
        return Err(Error::NotForRillo);
    }
    Ok(Parsed {
        source_domain: u32_at(message, 4),
        link_id: u64_at(message, start + STRKEY_LEN),
    })
}
