use std::path::Path;

use laravel::config::database::{ConnectionConfig, Database};
use laravel::config::{self, Env};

#[config::section]
fn database(env: &Env) -> Database {
    let mut database = Database::from_env(env);
    let url = env
        .get::<String>("DEMO_DATABASE_URL")
        .filter(|v| !v.trim().is_empty())
        .unwrap_or_else(|| "sqlite://storage/database/demo.sqlite3?mode=rwc".to_owned());

    if let Some(path) = url
        .strip_prefix("sqlite://")
        .and_then(|rest| rest.split('?').next())
        && let Some(parent) = Path::new(path).parent()
        && !parent.as_os_str().is_empty()
    {
        let _ = std::fs::create_dir_all(parent);
    }

    database.default = "demo".to_owned();
    database
        .add_connection("demo", ConnectionConfig::new(url))
        .apply_env(env);
    database
}
