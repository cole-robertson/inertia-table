use laravel::db::{self, AssertSqlSafe};
use laravel::http::{IntoResponse, Json, Request, Response, StatusCode};
use laravel_table::export::render_csv;
use laravel_table::prelude::*;
use serde_json::{Value, json};

pub const DEMO_SECRET: &[u8] = b"inertia-table-demo-hmac-secret-v1";

pub fn signer() -> Signer {
    Signer::new(DEMO_SECRET, 86_400)
}

pub fn signed_endpoints(table_key: &str) -> TableEndpoints {
    let s = signer();
    let tok = |purpose: &str| {
        s.sign(json!({
            "table_key": table_key,
            "user_id": "demo",
            "purpose": purpose,
        }))
    };
    TableEndpoints {
        action: Some(format!("/_table/action?token={}", tok("action"))),
        edit: Some(format!("/_table/edit?token={}", tok("edit"))),
        expand: Some(format!("/_table/expand?token={}", tok("expand"))),
        filter_options: Some(format!("/_table/filter-options?token={}", tok("filter_options"))),
        export: Some(format!("/_table/export?token={}", tok("export"))),
        views: Some(format!("/_table/views?token={}", tok("views"))),
    }
}

fn json_resp(val: Value, status: StatusCode) -> Response {
    Response::new(Json(val)).with_status(status)
}

fn verify_token(request: &Request, purpose: &str) -> Result<Value, Response> {
    let query = request.uri().query().unwrap_or("");
    let token = url::form_urlencoded::parse(query.as_bytes())
        .find(|(k, _)| k == "token")
        .map(|(_, v)| v.into_owned())
        .unwrap_or_default();

    signer()
        .verify(&token, Some("demo"), Some(purpose))
        .map_err(|e| json_resp(json!({ "error": format!("Invalid token: {e}") }), StatusCode::FORBIDDEN))
}

fn json_body(request: &Request) -> Value {
    request.json::<Value>().unwrap_or_else(|_| json!({}))
}

pub async fn action(request: Request) -> laravel::Result<Response> {
    let payload = match verify_token(&request, "action") {
        Ok(p) => p,
        Err(resp) => return Ok(resp),
    };
    let table_key = payload["table_key"].as_str().unwrap_or("users");
    let body = json_body(&request);
    let action_key = body["action"].as_str().unwrap_or("");
    let sel = &body["selection"];
    let data = &body["data"];

    let conn = db::connection("demo")?;

    let all_selected = sel["all"].as_bool().unwrap_or(false);
    let keys: Vec<i64> = sel["keys"]
        .as_array()
        .map(|arr| {
            arr.iter()
                .filter_map(|v| v.as_i64().or_else(|| v.as_str().and_then(|s| s.parse().ok())))
                .collect()
        })
        .unwrap_or_default();
    let excluded: Vec<i64> = sel["excluded"]
        .as_array()
        .map(|arr| {
            arr.iter()
                .filter_map(|v| v.as_i64().or_else(|| v.as_str().and_then(|s| s.parse().ok())))
                .collect()
        })
        .unwrap_or_default();

    let db_table = match table_key {
        "orders" => "orders",
        "products" => "products",
        _ => "users",
    };

    let target_ids: Vec<i64> = if all_selected {
        let all_ids: Vec<i64> = conn
            .query(AssertSqlSafe(format!("SELECT id FROM {db_table}")))
            .select_as::<i64>()
            .await?;
        all_ids
            .into_iter()
            .filter(|id| !excluded.contains(id))
            .collect()
    } else {
        keys
    };

    if target_ids.is_empty() {
        return Ok(json_resp(
            json!({ "message": "No rows selected." }),
            StatusCode::UNPROCESSABLE_ENTITY,
        ));
    }

    match (db_table, action_key) {
        ("users", "activate") => {
            for id in &target_ids {
                db::query!(conn, "UPDATE users SET status = 'active' WHERE id = {id}")
                    .statement()
                    .await?;
            }
        }
        ("users", "deactivate") => {
            let reason = data["reason"].as_str().unwrap_or("").trim();
            if data.get("reason").is_some() && reason.len() > 200 {
                return Ok(json_resp(
                    json!({ "errors": { "reason": "Reason must be 200 characters or fewer." } }),
                    StatusCode::UNPROCESSABLE_ENTITY,
                ));
            }
            for id in &target_ids {
                if reason.is_empty() {
                    db::query!(conn, "UPDATE users SET status = 'blocked' WHERE id = {id}")
                        .statement()
                        .await?;
                } else {
                    let bio = format!("Deactivated: {reason}");
                    db::query!(
                        conn,
                        "UPDATE users SET status = 'blocked', bio = {bio} WHERE id = {id}"
                    )
                    .statement()
                    .await?;
                }
            }
        }
        ("users", "reassign_role") => {
            let role = data["role"].as_str().unwrap_or("").trim();
            if !["admin", "editor", "viewer", "billing"].contains(&role) {
                return Ok(json_resp(
                    json!({ "errors": { "role": "Please choose a valid role." } }),
                    StatusCode::UNPROCESSABLE_ENTITY,
                ));
            }
            let is_admin: i64 = if role == "admin" { 1 } else { 0 };
            for id in &target_ids {
                db::query!(
                    conn,
                    "UPDATE users SET role = {role}, is_admin = {is_admin} WHERE id = {id}"
                )
                .statement()
                .await?;
            }
        }
        ("users", "verify") => {
            for id in &target_ids {
                db::query!(
                    conn,
                    "UPDATE users SET verified_on = '2026-12-09' WHERE id = {id}"
                )
                .statement()
                .await?;
            }
        }
        ("users", "toggle_admin") => {
            for id in &target_ids {
                db::query!(
                    conn,
                    "UPDATE users SET is_admin = CASE WHEN is_admin = 1 THEN 0 ELSE 1 END WHERE id = {id}"
                )
                .statement()
                .await?;
            }
        }
        ("orders", "mark_shipped") => {
            for id in &target_ids {
                db::query!(conn, "UPDATE orders SET status = 'shipped' WHERE id = {id}")
                    .statement()
                    .await?;
            }
        }
        ("products", "restock") => {
            let qty = data["quantity"].as_i64().unwrap_or(25).clamp(1, 500);
            for id in &target_ids {
                db::query!(
                    conn,
                    "UPDATE products SET stock = stock + {qty}, status = 'in_stock' WHERE id = {id}"
                )
                .statement()
                .await?;
            }
        }
        _ => {
            return Ok(json_resp(
                json!({ "message": format!("Unknown action: {action_key}") }),
                StatusCode::UNPROCESSABLE_ENTITY,
            ));
        }
    }

    Ok(json_resp(
        json!({
            "ok": true,
            "count": target_ids.len(),
            "action": action_key,
        }),
        StatusCode::OK,
    ))
}

pub async fn edit(request: Request) -> laravel::Result<Response> {
    if let Err(resp) = verify_token(&request, "edit") {
        return Ok(resp);
    }
    let body = json_body(&request);
    let key: i64 = match body["key"]
        .as_i64()
        .or_else(|| body["key"].as_str().and_then(|s| s.parse().ok()))
    {
        Some(id) => id,
        None => {
            return Ok(json_resp(
                json!({ "error": "Invalid row key" }),
                StatusCode::UNPROCESSABLE_ENTITY,
            ));
        }
    };
    let attr = body["attribute"].as_str().unwrap_or("");
    let val = &body["value"];
    let conn = db::connection("demo")?;

    match attr {
        "name" => {
            let s = val.as_str().unwrap_or("").trim();
            if s.is_empty() {
                return Ok(json_resp(
                    json!({ "error": "Name is required." }),
                    StatusCode::UNPROCESSABLE_ENTITY,
                ));
            }
            if s.len() < 2 {
                return Ok(json_resp(
                    json!({ "error": "Name must be at least 2 characters." }),
                    StatusCode::UNPROCESSABLE_ENTITY,
                ));
            }
            db::query!(conn, "UPDATE users SET name = {s} WHERE id = {key}")
                .statement()
                .await?;
        }
        "status" => {
            let s = val.as_str().unwrap_or("");
            if !["active", "pending", "inactive", "blocked", "deleted"].contains(&s) {
                return Ok(json_resp(
                    json!({ "error": "Invalid status option." }),
                    StatusCode::UNPROCESSABLE_ENTITY,
                ));
            }
            db::query!(conn, "UPDATE users SET status = {s} WHERE id = {key}")
                .statement()
                .await?;
        }
        "role" => {
            let s = val.as_str().unwrap_or("");
            if !["admin", "editor", "viewer", "billing"].contains(&s) {
                return Ok(json_resp(
                    json!({ "error": "Invalid role option." }),
                    StatusCode::UNPROCESSABLE_ENTITY,
                ));
            }
            let is_admin: i64 = if s == "admin" { 1 } else { 0 };
            db::query!(
                conn,
                "UPDATE users SET role = {s}, is_admin = {is_admin} WHERE id = {key}"
            )
            .statement()
            .await?;
        }
        "visit_count" => {
            let n = val
                .as_i64()
                .or_else(|| val.as_str().and_then(|s| s.parse::<i64>().ok()));
            let Some(n) = n else {
                return Ok(json_resp(
                    json!({ "error": "Visits must be a whole number." }),
                    StatusCode::UNPROCESSABLE_ENTITY,
                ));
            };
            if n < 0 {
                return Ok(json_resp(
                    json!({ "error": "Visits cannot be negative." }),
                    StatusCode::UNPROCESSABLE_ENTITY,
                ));
            }
            db::query!(conn, "UPDATE users SET visit_count = {n} WHERE id = {key}")
                .statement()
                .await?;
        }
        "is_admin" => {
            let b = val.as_bool().unwrap_or(false);
            let i: i64 = if b { 1 } else { 0 };
            db::query!(conn, "UPDATE users SET is_admin = {i} WHERE id = {key}")
                .statement()
                .await?;
        }
        "verified_on" => {
            let s = val.as_str().map(str::trim).filter(|s| !s.is_empty());
            if let Some(d) = s && (d.len() != 10 || !d.as_bytes()[4].eq(&b'-')) {
                return Ok(json_resp(
                    json!({ "error": "Use YYYY-MM-DD format." }),
                    StatusCode::UNPROCESSABLE_ENTITY,
                ));
            }
            let opt = s.map(str::to_owned);
            db::query!(conn, "UPDATE users SET verified_on = {opt} WHERE id = {key}")
                .statement()
                .await?;
        }
        "bio" => {
            let s = val.as_str().unwrap_or("").trim();
            db::query!(conn, "UPDATE users SET bio = {s} WHERE id = {key}")
                .statement()
                .await?;
        }
        _ => {
            return Ok(json_resp(
                json!({ "error": format!("Column '{attr}' is not editable.") }),
                StatusCode::UNPROCESSABLE_ENTITY,
            ));
        }
    }

    Ok(json_resp(json!({ "ok": true }), StatusCode::OK))
}

pub async fn expand(request: Request) -> laravel::Result<Response> {
    let payload = match verify_token(&request, "expand") {
        Ok(p) => p,
        Err(resp) => return Ok(resp),
    };
    let table_key = payload["table_key"].as_str().unwrap_or("orders");
    let query = request.uri().query().unwrap_or("");
    let key: i64 = url::form_urlencoded::parse(query.as_bytes())
        .find(|(k, _)| k == "key")
        .and_then(|(_, v)| v.parse::<i64>().ok())
        .unwrap_or(0);

    let conn = db::connection("demo")?;
    if table_key == "orders" {
        #[derive(db::FromRow)]
        struct OrderDetail {
            order_number: String,
            notes: String,
            subtotal_cents: i64,
            tax_cents: i64,
            total_cents: i64,
            line_items_json: String,
        }
        let Some(row) = db::query!(
            conn,
            "SELECT order_number, notes, subtotal_cents, tax_cents, total_cents, line_items_json
             FROM orders WHERE id = {key}"
        )
        .select_one_as::<OrderDetail>()
        .await?
        else {
            return Ok(json_resp(json!({ "error": "Order not found" }), StatusCode::NOT_FOUND));
        };
        let items: Value = serde_json::from_str(&row.line_items_json).unwrap_or_else(|_| json!([]));
        return Ok(json_resp(
            json!({
                "data": {
                    "order_number": row.order_number,
                    "notes": row.notes,
                    "subtotal_cents": row.subtotal_cents,
                    "tax_cents": row.tax_cents,
                    "total_cents": row.total_cents,
                    "items": items,
                }
            }),
            StatusCode::OK,
        ));
    }

    #[derive(db::FromRow)]
    struct UserDetail {
        email: String,
        department: String,
        city: String,
        country: String,
        bio: String,
        created_at: String,
    }
    let Some(u) = db::query!(
        conn,
        "SELECT email, department, city, country, bio, created_at FROM users WHERE id = {key}"
    )
    .select_one_as::<UserDetail>()
    .await?
    else {
        return Ok(json_resp(json!({ "error": "User not found" }), StatusCode::NOT_FOUND));
    };

    Ok(json_resp(
        json!({
            "data": {
                "Email": u.email,
                "Department": u.department,
                "Location": format!("{}, {}", u.city, u.country),
                "Bio": u.bio,
                "Member Since": u.created_at,
            }
        }),
        StatusCode::OK,
    ))
}

pub async fn filter_options(request: Request) -> laravel::Result<Response> {
    if let Err(resp) = verify_token(&request, "filter_options") {
        return Ok(resp);
    }
    let query = request.uri().query().unwrap_or("");
    let attr = url::form_urlencoded::parse(query.as_bytes())
        .find(|(k, _)| k == "attribute")
        .map(|(_, v)| v.into_owned())
        .unwrap_or_default();

    let conn = db::connection("demo")?;
    let col = match attr.as_str() {
        "company" => "company",
        "department" => "department",
        "country" => "country",
        "role" => "role",
        _ => return Ok(json_resp(json!({ "options": [] }), StatusCode::OK)),
    };

    let vals: Vec<String> = conn
        .query(AssertSqlSafe(format!(
            "SELECT DISTINCT {col} FROM users ORDER BY {col} ASC"
        )))
        .select_as::<String>()
        .await?;

    let options: Vec<Value> = vals
        .into_iter()
        .map(|v| json!({ "value": v, "label": v }))
        .collect();
    Ok(json_resp(json!({ "options": options }), StatusCode::OK))
}

pub async fn export(request: Request) -> laravel::Result<Response> {
    let payload = match verify_token(&request, "export") {
        Ok(p) => p,
        Err(resp) => return Ok(resp),
    };
    let table_key = payload["table_key"].as_str().unwrap_or("users");
    let query = request.uri().query().unwrap_or("");
    let format = url::form_urlencoded::parse(query.as_bytes())
        .find(|(k, _)| k == "export")
        .map(|(_, v)| v.into_owned())
        .unwrap_or_else(|| "csv".to_owned());

    let conn = db::connection("demo")?;

    if table_key == "orders" {
        #[derive(db::FromRow)]
        struct OrdExp {
            order_number: String,
            customer_name: String,
            company: String,
            status: String,
            item_count: i64,
            total_cents: i64,
            ordered_on: String,
        }
        let rows = db::query!(
            conn,
            "SELECT order_number, customer_name, company, status, item_count, total_cents, ordered_on
             FROM orders ORDER BY ordered_on DESC, id DESC"
        )
        .select_as::<OrdExp>()
        .await?;

        if format == "json" {
            let list: Vec<Value> = rows
                .iter()
                .map(|r| {
                    json!({
                        "order_number": r.order_number,
                        "customer_name": r.customer_name,
                        "company": r.company,
                        "status": r.status,
                        "tons": r.item_count,
                        "total_usd": format!("{:.2}", r.total_cents as f64 / 100.0),
                        "ordered_on": r.ordered_on,
                    })
                })
                .collect();
            return Ok(Response::new(serde_json::to_string_pretty(&list).unwrap_or_default())
                .with_status(StatusCode::OK)
                .with_header("content-type", "application/json; charset=utf-8")
                .with_header("content-disposition", "attachment; filename=\"orders.json\""));
        }

        let headers = vec![
            "Order #".into(),
            "Customer".into(),
            "Company".into(),
            "Status".into(),
            "Tons".into(),
            "Total (USD)".into(),
            "Ordered On".into(),
        ];
        let body: Vec<Vec<String>> = rows
            .iter()
            .map(|r| {
                vec![
                    r.order_number.clone(),
                    r.customer_name.clone(),
                    r.company.clone(),
                    r.status.clone(),
                    r.item_count.to_string(),
                    format!("{:.2}", r.total_cents as f64 / 100.0),
                    r.ordered_on.clone(),
                ]
            })
            .collect();
        let csv = render_csv(&headers, &body, false);
        return Ok(Response::new(csv)
            .with_status(StatusCode::OK)
            .with_header("content-type", "text/csv; charset=utf-8")
            .with_header("content-disposition", "attachment; filename=\"orders.csv\""));
    }

    #[derive(db::FromRow)]
    struct UsrExp {
        id: i64,
        name: String,
        email: String,
        status: String,
        company: String,
        role: String,
        visit_count: i64,
    }
    let rows = db::query!(
        conn,
        "SELECT id, name, email, status, company, role, visit_count FROM users ORDER BY id ASC"
    )
    .select_as::<UsrExp>()
    .await?;

    if format == "json" {
        let list: Vec<Value> = rows
            .iter()
            .map(|r| {
                json!({
                    "id": r.id,
                    "name": r.name,
                    "email": r.email,
                    "status": r.status,
                    "company": r.company,
                    "role": r.role,
                    "visit_count": r.visit_count,
                })
            })
            .collect();
        return Ok(Response::new(serde_json::to_string_pretty(&list).unwrap_or_default())
            .with_status(StatusCode::OK)
            .with_header("content-type", "application/json; charset=utf-8")
            .with_header("content-disposition", "attachment; filename=\"users.json\""));
    }

    let headers = vec![
        "ID".into(),
        "Name".into(),
        "Email".into(),
        "Status".into(),
        "Company".into(),
        "Role".into(),
        "Visits".into(),
    ];
    let body: Vec<Vec<String>> = rows
        .iter()
        .map(|r| {
            vec![
                r.id.to_string(),
                r.name.clone(),
                r.email.clone(),
                r.status.clone(),
                r.company.clone(),
                r.role.clone(),
                r.visit_count.to_string(),
            ]
        })
        .collect();
    let csv = render_csv(&headers, &body, false);
    Ok(Response::new(csv)
        .with_status(StatusCode::OK)
        .with_header("content-type", "text/csv; charset=utf-8")
        .with_header("content-disposition", "attachment; filename=\"users.csv\""))
}

pub async fn load_saved_views(table_key: &str) -> laravel::Result<Vec<SavedViewItem>> {
    let conn = db::connection("demo")?;
    #[derive(db::FromRow)]
    struct ViewRow {
        id: i64,
        name: String,
        state_json: String,
        is_default: i64,
        created_at: String,
    }
    let rows = db::query!(
        conn,
        "SELECT id, name, state_json, is_default, created_at FROM saved_views WHERE table_key = {table_key} ORDER BY id ASC"
    )
    .select_as::<ViewRow>()
    .await?;

    Ok(rows
        .into_iter()
        .map(|r| SavedViewItem {
            id: json!(r.id),
            name: r.name,
            state: serde_json::from_str(&r.state_json).unwrap_or_else(|_| json!({})),
            is_default: r.is_default != 0,
            created_at: Some(r.created_at),
        })
        .collect())
}

pub async fn views_list(request: Request) -> laravel::Result<Response> {
    let payload = match verify_token(&request, "views") {
        Ok(p) => p,
        Err(resp) => return Ok(resp),
    };
    let table_key = payload["table_key"].as_str().unwrap_or("users");
    let items = load_saved_views(table_key).await?;
    Ok(json_resp(json!({ "views": items }), StatusCode::OK))
}

pub async fn views_create(request: Request) -> laravel::Result<Response> {
    let payload = match verify_token(&request, "views") {
        Ok(p) => p,
        Err(resp) => return Ok(resp),
    };
    let table_key = payload["table_key"].as_str().unwrap_or("users");
    let body = json_body(&request);
    let name = body["name"].as_str().unwrap_or("").trim();
    if name.is_empty() {
        return Ok(json_resp(
            json!({ "error": "View name is required." }),
            StatusCode::UNPROCESSABLE_ENTITY,
        ));
    }
    let is_default = body["isDefault"].as_bool().unwrap_or(false);
    let state_val = body.get("state").cloned().unwrap_or_else(|| json!({}));
    let state_str = serde_json::to_string(&state_val).unwrap_or_else(|_| "{}".into());

    let conn = db::connection("demo")?;
    if is_default {
        db::query!(
            conn,
            "UPDATE saved_views SET is_default = 0 WHERE table_key = {table_key}"
        )
        .statement()
        .await?;
    }
    let def_int: i64 = if is_default { 1 } else { 0 };
    let created_at = "2026-12-09T18:00:00Z";
    let id = db::query!(
        conn,
        "INSERT INTO saved_views (table_key, name, state_json, is_default, created_at)
         VALUES ({table_key}, {name}, {state_str}, {def_int}, {created_at})"
    )
    .insert_returning_id()
    .await?
    .unwrap_or(0);

    Ok(json_resp(
        json!({
            "view": {
                "id": id,
                "name": name,
                "state": state_val,
                "isDefault": is_default,
                "createdAt": created_at,
            }
        }),
        StatusCode::CREATED,
    ))
}

pub async fn views_update(request: Request) -> laravel::Result<Response> {
    let payload = match verify_token(&request, "views") {
        Ok(p) => p,
        Err(resp) => return Ok(resp),
    };
    let table_key = payload["table_key"].as_str().unwrap_or("users");
    let body = json_body(&request);
    let id = body["id"].as_i64().unwrap_or(0);
    let conn = db::connection("demo")?;

    if let Some(is_def) = body["isDefault"].as_bool() {
        if is_def {
            db::query!(
                conn,
                "UPDATE saved_views SET is_default = 0 WHERE table_key = {table_key}"
            )
            .statement()
            .await?;
        }
        let def_int: i64 = if is_def { 1 } else { 0 };
        db::query!(
            conn,
            "UPDATE saved_views SET is_default = {def_int} WHERE id = {id} AND table_key = {table_key}"
        )
        .statement()
        .await?;
    }
    if let Some(name) = body["name"].as_str().map(str::trim).filter(|s| !s.is_empty()) {
        db::query!(
            conn,
            "UPDATE saved_views SET name = {name} WHERE id = {id} AND table_key = {table_key}"
        )
        .statement()
        .await?;
    }
    Ok(json_resp(json!({ "ok": true }), StatusCode::OK))
}

pub async fn views_delete(request: Request) -> laravel::Result<Response> {
    let payload = match verify_token(&request, "views") {
        Ok(p) => p,
        Err(resp) => return Ok(resp),
    };
    let table_key = payload["table_key"].as_str().unwrap_or("users");
    let body = json_body(&request);
    let id = body["id"].as_i64().unwrap_or(0);
    let conn = db::connection("demo")?;
    db::query!(
        conn,
        "DELETE FROM saved_views WHERE id = {id} AND table_key = {table_key}"
    )
    .statement()
    .await?;
    Ok(json_resp(json!({ "ok": true }), StatusCode::OK))
}

pub async fn reset_demo(_request: Request) -> laravel::Result<Response> {
    crate::seed::reset_and_seed().await?;
    Ok(laravel::http::Redirect::to("/").into_response())
}
