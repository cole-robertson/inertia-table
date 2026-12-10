use laravel::db::{self, AssertSqlSafe};
use serde_json::json;

pub async fn ensure_seeded() -> laravel::Result<()> {
    let conn = db::connection("demo")?;
    ensure_schema(&conn).await?;
    let count: i64 = db::query!(conn, "SELECT COUNT(*) FROM users")
        .scalar::<i64>()
        .await?
        .unwrap_or(0);
    if count == 0 {
        populate(&conn).await?;
    }
    Ok(())
}

pub async fn reset_and_seed() -> laravel::Result<()> {
    let conn = db::connection("demo")?;
    ensure_schema(&conn).await?;
    for table in ["users", "orders", "crons", "daemons", "products", "saved_views"] {
        conn.query(AssertSqlSafe(format!("DELETE FROM {table}")))
            .statement()
            .await?;
    }
    populate(&conn).await?;
    Ok(())
}

async fn ensure_schema(conn: &db::Connection) -> laravel::Result<()> {
    let ddls = [
        "CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            status TEXT NOT NULL,
            company TEXT NOT NULL,
            role TEXT NOT NULL,
            department TEXT NOT NULL,
            country TEXT NOT NULL,
            city TEXT NOT NULL,
            visit_count INTEGER NOT NULL,
            spend_cents INTEGER NOT NULL,
            is_admin INTEGER NOT NULL DEFAULT 0,
            verified_on TEXT,
            bio TEXT NOT NULL DEFAULT '',
            avatar_bg TEXT NOT NULL DEFAULT '#2563eb',
            created_at TEXT NOT NULL
        )",
        "CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY,
            order_number TEXT NOT NULL,
            customer_name TEXT NOT NULL,
            company TEXT NOT NULL,
            status TEXT NOT NULL,
            item_count INTEGER NOT NULL,
            subtotal_cents INTEGER NOT NULL,
            tax_cents INTEGER NOT NULL,
            total_cents INTEGER NOT NULL,
            ordered_on TEXT NOT NULL,
            notes TEXT NOT NULL DEFAULT '',
            line_items_json TEXT NOT NULL
        )",
        "CREATE TABLE IF NOT EXISTS crons (
            id INTEGER PRIMARY KEY,
            command TEXT NOT NULL,
            frequency TEXT NOT NULL,
            user_name TEXT NOT NULL,
            status TEXT NOT NULL,
            last_duration_ms INTEGER NOT NULL,
            last_run_at TEXT NOT NULL
        )",
        "CREATE TABLE IF NOT EXISTS daemons (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            command TEXT NOT NULL,
            processes INTEGER NOT NULL,
            memory_mb INTEGER NOT NULL,
            status TEXT NOT NULL,
            uptime_hours INTEGER NOT NULL
        )",
        "CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY,
            sku TEXT NOT NULL,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            price_cents INTEGER NOT NULL,
            stock INTEGER NOT NULL,
            rating REAL NOT NULL,
            status TEXT NOT NULL,
            summary TEXT NOT NULL,
            color_hex TEXT NOT NULL
        )",
        "CREATE TABLE IF NOT EXISTS saved_views (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            table_key TEXT NOT NULL,
            name TEXT NOT NULL,
            state_json TEXT NOT NULL,
            is_default INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        )",
    ];
    for ddl in ddls {
        conn.query(AssertSqlSafe(ddl.to_owned())).statement().await?;
    }
    Ok(())
}

async fn populate(conn: &db::Connection) -> laravel::Result<()> {
    let first_names = [
        "Ada", "Grace", "Alan", "Margaret", "Linus", "Ken", "Barbara", "Donald",
        "Katherine", "Radia", "Tim", "Frances", "Edsger", "Hedy", "Niklaus", "Sophie",
        "Clair", "Elena", "Marcus", "Nadia", "Devon", "Priya", "Owen", "Camila",
    ];
    let last_names = [
        "Lovelace", "Hopper", "Turing", "Hamilton", "Torvalds", "Thompson", "Liskov", "Knuth",
        "Johnson", "Perlman", "Berners", "Allen", "Dijkstra", "Lamarr", "Wirth", "Wilson",
        "Vance", "Moreau", "Patel", "Kowalski", "Sato", "Okafor", "Reyes", "Lindqvist",
    ];
    let companies = [
        "Union Pacific", "BNSF Logistics", "Heartland Grain", "Apex Bulk Terminals",
        "Midwest Transload", "Cascade Rail", "Prairie Aggregates", "Summit Cement",
        "Ironwood Freight", "Harbor Minerals", "Delta Silo Corp", "Great Plains Energy",
    ];
    let statuses = ["active", "active", "active", "pending", "inactive", "blocked", "deleted"];
    let roles = ["admin", "editor", "editor", "viewer", "viewer", "billing"];
    let depts = ["Operations", "Dispatch", "Engineering", "Finance", "Yard Control", "Compliance"];
    let locations = [
        ("US", "Omaha"), ("US", "Kansas City"), ("US", "Houston"), ("US", "Chicago"),
        ("CA", "Calgary"), ("CA", "Vancouver"), ("CA", "Winnipeg"), ("US", "Denver"),
    ];
    let avatar_bgs = ["#2563eb", "#059669", "#7c3aed", "#d97706", "#0284c7", "#db2777"];

    for i in 1..=96i64 {
        let idx = (i - 1) as usize;
        let first = first_names[idx % first_names.len()];
        let last = last_names[(idx / 4 + idx * 3) % last_names.len()];
        let name = if i == 96 {
            "=CMD('calc') Formula Guard Demo".to_owned()
        } else {
            format!("{first} {last}")
        };
        let email = format!("{}.{}{}@example.com", first.to_ascii_lowercase(), last.to_ascii_lowercase(), i);
        let status = statuses[idx % statuses.len()];
        let company = companies[idx % companies.len()];
        let role = roles[idx % roles.len()];
        let dept = depts[(idx * 5) % depts.len()];
        let (country, city) = locations[idx % locations.len()];
        let visit_count = 120 + ((i * 73) % 2400);
        let spend_cents = 15_000 + ((i * 19_300) % 480_000);
        let is_admin: i64 = if role == "admin" { 1 } else { 0 };
        let verified_on: Option<String> = if i % 6 == 0 {
            None
        } else {
            let month = 1 + (idx % 12);
            let day = 1 + ((idx * 3) % 27);
            Some(format!("2025-{month:02}-{day:02}"))
        };
        let bio = format!("{role} in {dept} at {company}, based in {city}.");
        let avatar_bg = avatar_bgs[idx % avatar_bgs.len()];
        let month = 1 + ((idx * 2) % 12);
        let day = 1 + ((idx * 5) % 27);
        let created_at = format!("2025-{month:02}-{day:02} 09:30");

        db::query!(
            conn,
            "INSERT INTO users (id, name, email, status, company, role, department, country, city, visit_count, spend_cents, is_admin, verified_on, bio, avatar_bg, created_at)
             VALUES ({i}, {name}, {email}, {status}, {company}, {role}, {dept}, {country}, {city}, {visit_count}, {spend_cents}, {is_admin}, {verified_on}, {bio}, {avatar_bg}, {created_at})"
        )
        .statement()
        .await?;
    }

    // 48 orders with realistic line items
    let order_statuses = ["paid", "paid", "shipped", "processing", "pending", "cancelled"];
    let commodities = ["Portland Cement", "Frac Sand", "Yellow Corn", "Crushed Limestone", "Potash", "Steel Coil"];
    for i in 1..=48i64 {
        let idx = (i - 1) as usize;
        let order_number = format!("ORD-2026-{:04}", 1000 + i);
        let customer = format!("{} {}", first_names[idx % first_names.len()], last_names[(idx * 2) % last_names.len()]);
        let company = companies[idx % companies.len()];
        let status = order_statuses[idx % order_statuses.len()];
        let line_count = 2 + (idx % 3);
        let mut items = Vec::new();
        let mut subtotal: i64 = 0;
        let mut total_qty: i64 = 0;
        for li in 0..line_count {
            let qty = 10 + ((idx + li * 7) % 45) as i64;
            let unit_cents = 4_500 + (((idx + li) * 1_750) % 12_000) as i64;
            let line_total = qty * unit_cents;
            subtotal += line_total;
            total_qty += qty;
            items.push(json!({
                "sku": format!("MAT-{:03}", (idx + li * 3) % 90 + 10),
                "commodity": commodities[(idx + li) % commodities.len()],
                "tons": qty,
                "unit_price_cents": unit_cents,
                "line_total_cents": line_total,
            }));
        }
        let tax = subtotal * 7 / 100;
        let total = subtotal + tax;
        let month = 1 + (idx % 12);
        let day = 1 + ((idx * 3) % 27);
        let ordered_on = format!("2026-{month:02}-{day:02}");
        let notes = if i % 5 == 0 {
            "Priority railcars spotted on Track 4"
        } else {
            "Standard transload schedule"
        };
        let line_items_json = serde_json::to_string(&items).unwrap_or_else(|_| "[]".into());

        db::query!(
            conn,
            "INSERT INTO orders (id, order_number, customer_name, company, status, item_count, subtotal_cents, tax_cents, total_cents, ordered_on, notes, line_items_json)
             VALUES ({i}, {order_number}, {customer}, {company}, {status}, {total_qty}, {subtotal}, {tax}, {total}, {ordered_on}, {notes}, {line_items_json})"
        )
        .statement()
        .await?;
    }

    // 18 crons & 18 daemons for Multiple Tables showcase
    let cron_cmds = [
        "php artisan schedule:run", "bin/rails solid_queue:cleanup", "cargo run -- data:sync",
        "litestream snapshot --all", "pg_dump --format=custom", "curl -fsS /up",
    ];
    let freqs = ["* * * * *", "*/5 * * * *", "0 * * * *", "0 2 * * *", "0 0 * * 0"];
    let run_statuses = ["healthy", "healthy", "healthy", "warning", "failed"];
    for i in 1..=18i64 {
        let idx = (i - 1) as usize;
        let cmd = format!("{} --shard={}", cron_cmds[idx % cron_cmds.len()], (idx % 3) + 1);
        let freq = freqs[idx % freqs.len()];
        let user_name = if idx % 2 == 0 { "deploy" } else { "root" };
        let status = run_statuses[idx % run_statuses.len()];
        let dur = 85 + ((i * 211) % 3400);
        let last_run = format!("2026-12-09 {:02}:{:02}", (idx % 23), (idx * 7) % 59);
        db::query!(
            conn,
            "INSERT INTO crons (id, command, frequency, user_name, status, last_duration_ms, last_run_at)
             VALUES ({i}, {cmd}, {freq}, {user_name}, {status}, {dur}, {last_run})"
        )
        .statement()
        .await?;
    }

    let daemon_names = [
        "queue-worker", "scale-gateway", "lidar-ingest", "websocket-hub",
        "pdf-renderer", "bol-ocr-pool",
    ];
    let daemon_statuses = ["running", "running", "running", "restarting", "stopped"];
    for i in 1..=18i64 {
        let idx = (i - 1) as usize;
        let name = format!("{}-{}", daemon_names[idx % daemon_names.len()], (idx / 6) + 1);
        let cmd = format!("/usr/local/bin/{} --workers={}", daemon_names[idx % daemon_names.len()], 2 + (idx % 4));
        let procs = 1 + (i % 4);
        let mem = 64 + ((i * 47) % 512);
        let status = daemon_statuses[idx % daemon_statuses.len()];
        let uptime = 12 + ((i * 31) % 900);
        db::query!(
            conn,
            "INSERT INTO daemons (id, name, command, processes, memory_mb, status, uptime_hours)
             VALUES ({i}, {name}, {cmd}, {procs}, {mem}, {status}, {uptime})"
        )
        .statement()
        .await?;
    }

    // 36 products for Headless Catalog card grid
    let categories = ["LiDAR Sensors", "Scale Gateways", "Rail Hardware", "Edge Compute", "Safety Gear", "Analytics"];
    let prod_statuses = ["in_stock", "in_stock", "low_stock", "preorder"];
    let colors = ["#2563eb", "#059669", "#7c3aed", "#ea580c", "#0891b2", "#4f46e5"];
    for i in 1..=36i64 {
        let idx = (i - 1) as usize;
        let sku = format!("RBK-{:04}", 2000 + i);
        let cat = categories[idx % categories.len()];
        let name = format!("{} Pro Mk.{}", cat.trim_end_matches('s'), (idx / 6) + 1);
        let price_cents = 19_900 + ((i * 14_500) % 290_000);
        let stock = if idx % 4 == 3 { 0 } else { 4 + ((i * 9) % 85) };
        let rating = 3.8 + (((i * 7) % 12) as f64) * 0.1;
        let status = prod_statuses[idx % prod_statuses.len()];
        let summary = format!("Industrial-grade {cat} unit calibrated for outdoor rail & transload terminals.");
        let color = colors[idx % colors.len()];
        db::query!(
            conn,
            "INSERT INTO products (id, sku, name, category, price_cents, stock, rating, status, summary, color_hex)
             VALUES ({i}, {sku}, {name}, {cat}, {price_cents}, {stock}, {rating}, {status}, {summary}, {color})"
        )
        .statement()
        .await?;
    }

    // Pre-seeded Saved Views
    let default_views = [
        (
            "Active Admins",
            json!({
                "search": "",
                "sort": [{ "attribute": "visit_count", "direction": "desc" }],
                "filters": [
                    { "attribute": "status", "clause": "in", "value": ["active"] },
                    { "attribute": "is_admin", "clause": "equals", "value": "true" }
                ],
                "perPage": 15
            }),
            0i64,
        ),
        (
            "High Traffic (1000+)",
            json!({
                "search": "",
                "sort": [{ "attribute": "visit_count", "direction": "desc" }],
                "filters": [
                    { "attribute": "visit_count", "clause": "greater_than_or_equal", "value": "1000" }
                ],
                "perPage": 30
            }),
            0i64,
        ),
        (
            "Unverified Accounts",
            json!({
                "search": "",
                "sort": [{ "attribute": "name", "direction": "asc" }],
                "filters": [
                    { "attribute": "verified_on", "clause": "is_not_set", "value": null }
                ],
                "perPage": 15
            }),
            0i64,
        ),
    ];

    for (name, state, is_def) in default_views {
        let state_str = serde_json::to_string(&state).unwrap();
        let created_at = "2026-12-09T12:00:00Z";
        db::query!(
            conn,
            "INSERT INTO saved_views (table_key, name, state_json, is_default, created_at)
             VALUES ('users', {name}, {state_str}, {is_def}, {created_at})"
        )
        .statement()
        .await?;
    }

    Ok(())
}
