use laravel::container::Container;
use laravel::foundation::{Application, ApplicationBuilder, ServiceProvider};
use laravel::http::middleware::PreventRequestForgery;
use laravel::inertia;

use crate::http::middleware::HandleInertiaRequests;
use crate::{routes, seed};

struct DemoBootstrapProvider;

impl ServiceProvider for DemoBootstrapProvider {
    async fn boot(&self, _app: &Container) -> laravel::Result<()> {
        seed::ensure_seeded().await?;
        Ok(())
    }
}

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_providers(|providers| {
            providers.add(DemoBootstrapProvider);
        })
        .with_routing(|routing, _| {
            routing.web(routes::web::routes).health("/up");
        })
        .with_middleware(|middleware, _| {
            let _ = middleware.try_trust_proxies(vec![
                "127.0.0.1/32".to_owned(),
                "::1/128".to_owned(),
            ]);
            middleware.web(|web| {
                // Public interactive demo endpoints use HMAC-signed tokens directly
                web.remove::<PreventRequestForgery>();
                web.append(inertia::middleware(HandleInertiaRequests));
            });
        })
}

pub fn create() -> Application {
    configure().create()
}
