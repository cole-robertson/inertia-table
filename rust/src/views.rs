use std::sync::{Arc, Mutex};

use serde_json::Value;

use crate::protocol::SavedViewItem;

pub trait ViewsStore: Send + Sync {
    fn list(&self, table_key: &str, user_id: Option<&str>) -> Vec<SavedViewItem>;
    fn create(
        &self,
        table_key: &str,
        user_id: Option<&str>,
        name: &str,
        state: Value,
        is_default: bool,
    ) -> SavedViewItem;
    fn update(
        &self,
        id: &str,
        table_key: &str,
        user_id: Option<&str>,
        name: Option<&str>,
        is_default: Option<bool>,
    ) -> Option<SavedViewItem>;
    fn delete(&self, id: &str, table_key: &str, user_id: Option<&str>) -> bool;
}

#[derive(Clone, Debug)]
struct StoredView {
    id: u64,
    table_key: String,
    user_id: Option<String>,
    name: String,
    state: Value,
    is_default: bool,
}

#[derive(Clone, Default)]
pub struct MemoryViewsStore {
    inner: Arc<Mutex<(u64, Vec<StoredView>)>>,
}

impl MemoryViewsStore {
    pub fn new() -> Self {
        Self {
            inner: Arc::new(Mutex::new((1, Vec::new()))),
        }
    }
}

impl ViewsStore for MemoryViewsStore {
    fn list(&self, table_key: &str, user_id: Option<&str>) -> Vec<SavedViewItem> {
        let guard = self.inner.lock().expect("views store lock");
        guard
            .1
            .iter()
            .filter(|v| {
                v.table_key == table_key
                    && (user_id.is_none() || v.user_id.as_deref() == user_id)
            })
            .map(|v| SavedViewItem {
                id: Value::from(v.id),
                name: v.name.clone(),
                state: v.state.clone(),
                is_default: v.is_default,
                created_at: None,
            })
            .collect()
    }

    fn create(
        &self,
        table_key: &str,
        user_id: Option<&str>,
        name: &str,
        state: Value,
        is_default: bool,
    ) -> SavedViewItem {
        let mut guard = self.inner.lock().expect("views store lock");
        if is_default {
            for v in &mut guard.1 {
                if v.table_key == table_key
                    && (user_id.is_none() || v.user_id.as_deref() == user_id)
                {
                    v.is_default = false;
                }
            }
        }
        let id = guard.0;
        guard.0 += 1;
        guard.1.push(StoredView {
            id,
            table_key: table_key.to_owned(),
            user_id: user_id.map(str::to_owned),
            name: name.to_owned(),
            state: state.clone(),
            is_default,
        });
        SavedViewItem {
            id: Value::from(id),
            name: name.to_owned(),
            state,
            is_default,
            created_at: None,
        }
    }

    fn update(
        &self,
        id: &str,
        table_key: &str,
        user_id: Option<&str>,
        name: Option<&str>,
        is_default: Option<bool>,
    ) -> Option<SavedViewItem> {
        let mut guard = self.inner.lock().expect("views store lock");
        if is_default == Some(true) {
            for v in &mut guard.1 {
                if v.table_key == table_key
                    && (user_id.is_none() || v.user_id.as_deref() == user_id)
                {
                    v.is_default = false;
                }
            }
        }
        let found = guard.1.iter_mut().find(|v| {
            v.id.to_string() == id
                && v.table_key == table_key
                && (user_id.is_none() || v.user_id.as_deref() == user_id)
        })?;
        if let Some(n) = name {
            found.name = n.to_owned();
        }
        if let Some(def) = is_default {
            found.is_default = def;
        }
        Some(SavedViewItem {
            id: Value::from(found.id),
            name: found.name.clone(),
            state: found.state.clone(),
            is_default: found.is_default,
            created_at: None,
        })
    }

    fn delete(&self, id: &str, table_key: &str, user_id: Option<&str>) -> bool {
        let mut guard = self.inner.lock().expect("views store lock");
        let before = guard.1.len();
        guard.1.retain(|v| {
            !(v.id.to_string() == id
                && v.table_key == table_key
                && (user_id.is_none() || v.user_id.as_deref() == user_id))
        });
        guard.1.len() < before
    }
}
