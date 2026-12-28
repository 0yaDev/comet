use soroban_sdk::{
    contract, contractimpl, Address, BytesN, Env, Map, String, Vec,
};

#[contract]
pub struct ClaudeUsage;

#[contractimpl]
impl ClaudeUsage {
    /// Record a CLAUDE.md analysis on-chain.
    ///
    /// Idea 1: Immutable blockchain timestamp records when each analysis happened.
    /// Idea 3: First analyzer per bounty gets an on-chain badge.
    pub fn record_usage(
        env: Env,
        user: Address,
        bounty_id: String,
        claude_md_hash: BytesN<32>,
        payment_hash: BytesN<32>,
    ) {
        user.require_auth();

        let key = (user.clone(), bounty_id.clone(), claude_md_hash.clone());
        let now = env.ledger().timestamp();

        // Record the usage receipt with timestamp (idea 1)
        let receipt = UsageReceipt {
            payment_hash,
            timestamp: now,
            analyzer: env.current_contract_address(),
        };
        env.storage().set(&DataKey::Usage(key.clone()), &receipt);

        // Mark first analyzer for this bounty (idea 3: on-chain badge)
        let is_first = !env.storage().has(&DataKey::FirstAnalyzer(bounty_id.clone()));
        if is_first {
            env.storage().set(&DataKey::FirstAnalyzer(bounty_id), &user);
        }
    }

    /// Get the first analyzer (badge owner) for a bounty.
    pub fn get_first_analyzer(env: Env, bounty_id: String) -> Option<Address> {
        env.storage().get(&DataKey::FirstAnalyzer(bounty_id))
    }

    /// Verify that a usage receipt exists for this user, bounty, and CLAUDE.md hash.
    pub fn verify_usage(
        env: Env,
        user: Address,
        bounty_id: String,
        claude_md_hash: BytesN<32>,
    ) -> bool {
        env.storage()
            .has(&DataKey::Usage((user, bounty_id, claude_md_hash)))
    }

    /// Get all usage receipts for a user.
    pub fn get_usage_by_user(env: Env, user: Address) -> Vec<UsageReceipt> {
        // Iterate storage is not directly supported in Soroban without a prefix scan.
        // Return empty for now; the frontend can query per-bounty instead.
        Vec::new(&env)
    }

    /// Get total number of usage receipts stored.
    pub fn total_usage(env: Env) -> u32 {
        // Simple counter - in production this would be tracked incrementally
        env.storage().get(&DataKey::TotalCount).unwrap_or(0)
    }
}

#[derive(Clone)]
enum DataKey {
    Usage((Address, String, BytesN<32>)),
    FirstAnalyzer(String),
    TotalCount,
}

impl soroban_sdk::StorageKey for DataKey {}

#[derive(Clone, Debug, Eq, PartialEq)]
struct UsageReceipt {
    payment_hash: BytesN<32>,
    timestamp: u64,
    analyzer: Address,
}

impl soroban_sdk::ValType for UsageReceipt {}
