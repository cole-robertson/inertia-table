use laravel::prelude::*;

use crate::http::handlers::{endpoints, pages};

pub fn routes(router: &mut Router) {
    // 14 interactive showcase routes covering every Inertia Table v5 feature
    router.get("/", pages::overview);
    router.get("/wide-and-sticky", pages::wide_and_sticky);
    router.get("/multiple-tables", pages::multiple_tables);
    router.get("/filtering", pages::filtering);
    router.get("/power-search", pages::power_search);
    router.get("/orders", pages::orders);
    router.get("/actions", pages::actions);
    router.get("/inline-editing", pages::inline_editing);
    router.get("/saved-views", pages::saved_views);
    router.get("/translations", pages::translations);
    router.get("/theming", pages::theming);
    router.get("/slots", pages::slots);
    router.get("/renderers", pages::renderers);
    router.get("/catalog", pages::catalog);

    // Signed interactive table endpoints (backed by SQLite)
    router.post("/_table/action", endpoints::action);
    router.patch("/_table/edit", endpoints::edit);
    router.get("/_table/expand", endpoints::expand);
    router.get("/_table/filter-options", endpoints::filter_options);
    router.get("/_table/export", endpoints::export);
    router.post("/_table/export", endpoints::export);
    router.get("/_table/views", endpoints::views_list);
    router.post("/_table/views", endpoints::views_create);
    router.patch("/_table/views", endpoints::views_update);
    router.delete("/_table/views", endpoints::views_delete);

    // Reset demo SQLite DB
    router.post("/demo/reset", endpoints::reset_demo);
}
