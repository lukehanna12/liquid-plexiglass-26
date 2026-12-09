//! Finite constant RGBA16Float block identity; not an adaptive codec selector.
use crate::{Error, Result};
pub fn try_constant_half_storage_block_v1(words: &[u16; 128]) -> Result<Option<[u16; 128]>> {
    if words.iter().any(|w| w & 0x7c00 == 0x7c00) {
        return Err(Error("finite binary16 words required"));
    }
    if (4..128).any(|i| words[i] != words[i % 4]) {
        return Ok(None);
    }
    Ok(Some(*words))
}
