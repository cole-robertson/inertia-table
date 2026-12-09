use std::time::{SystemTime, UNIX_EPOCH};

use base64::Engine as _;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use hmac::{Hmac, Mac};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::Sha256;
use subtle::ConstantTimeEq as _;

type HmacSha256 = Hmac<Sha256>;

#[derive(Debug, thiserror::Error)]
pub enum TokenError {
    #[error("missing token")]
    Missing,
    #[error("malformed token")]
    Malformed,
    #[error("invalid signature")]
    InvalidSignature,
    #[error("token expired")]
    Expired,
    #[error("token purpose mismatch")]
    PurposeMismatch,
    #[error("token user mismatch")]
    UserMismatch,
}

#[derive(Serialize, Deserialize)]
struct Envelope {
    p: Value,
    exp: u64,
}

#[derive(Clone, Debug)]
pub struct Signer {
    secret: Vec<u8>,
    ttl_secs: u64,
}

impl Signer {
    pub fn new(secret: impl Into<Vec<u8>>, ttl_secs: u64) -> Self {
        Self {
            secret: secret.into(),
            ttl_secs,
        }
    }

    pub fn sign(&self, payload: Value) -> String {
        self.sign_with_ttl(payload, self.ttl_secs)
    }

    pub fn sign_with_ttl(&self, payload: Value, ttl_secs: u64) -> String {
        let now = now_secs();
        let envelope = Envelope {
            p: payload,
            exp: now.saturating_add(ttl_secs),
        };
        let json = serde_json::to_vec(&envelope).expect("envelope serializes");
        let encoded = URL_SAFE_NO_PAD.encode(json);
        let sig = self.hmac_b64(encoded.as_bytes());
        format!("{encoded}.{sig}")
    }

    pub fn verify(
        &self,
        token: &str,
        expected_user_id: Option<&str>,
        expected_purpose: Option<&str>,
    ) -> Result<Value, TokenError> {
        if token.is_empty() {
            return Err(TokenError::Missing);
        }
        let Some((encoded, sig)) = token.split_once('.') else {
            return Err(TokenError::Malformed);
        };
        let expected_sig = self.hmac_b64(encoded.as_bytes());
        if sig.as_bytes().ct_eq(expected_sig.as_bytes()).unwrap_u8() != 1 {
            return Err(TokenError::InvalidSignature);
        }

        let decoded = URL_SAFE_NO_PAD
            .decode(encoded)
            .map_err(|_| TokenError::Malformed)?;
        let envelope: Envelope =
            serde_json::from_slice(&decoded).map_err(|_| TokenError::Malformed)?;

        if envelope.exp < now_secs() {
            return Err(TokenError::Expired);
        }

        if let Some(purpose) = expected_purpose {
            let actual = envelope.p.get("purpose").and_then(Value::as_str).unwrap_or("");
            if actual != purpose {
                return Err(TokenError::PurposeMismatch);
            }
        }

        if let Some(uid) = expected_user_id {
            let actual = envelope
                .p
                .get("user_id")
                .map(|v| match v {
                    Value::String(s) => s.clone(),
                    other => other.to_string(),
                })
                .unwrap_or_default();
            if actual != uid {
                return Err(TokenError::UserMismatch);
            }
        }

        Ok(envelope.p)
    }

    fn hmac_b64(&self, data: &[u8]) -> String {
        let mut mac = HmacSha256::new_from_slice(&self.secret).expect("HMAC key accepts any size");
        mac.update(data);
        URL_SAFE_NO_PAD.encode(mac.finalize().into_bytes())
    }
}

fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}
