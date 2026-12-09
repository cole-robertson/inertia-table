FROM ruby:3.4-bookworm

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    pkg-config \
    libssl-dev \
    libsqlite3-dev \
    sqlite3 \
    libyaml-dev \
    ca-certificates \
    curl \
    git \
    gnupg \
    && rm -rf /var/lib/apt/lists/*

# Node.js 22 (multi-arch via NodeSource) + pnpm
RUN curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
    && apt-get install -y --no-install-recommends nodejs \
    && rm -rf /var/lib/apt/lists/* \
    && corepack enable \
    && corepack prepare pnpm@10 --activate

# Rust toolchain (multi-arch via rustup)
ENV RUSTUP_HOME=/usr/local/rustup
RUN CARGO_HOME=/usr/local/cargo curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | CARGO_HOME=/usr/local/cargo sh -s -- -y --default-toolchain 1.100.1 --component clippy,rustfmt \
    && ln -sf /usr/local/cargo/bin/* /usr/local/bin/ \
    && chmod -R a+rX /usr/local/rustup /usr/local/cargo
ENV CARGO_HOME=/tmp/cargo
