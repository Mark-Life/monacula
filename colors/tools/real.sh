#!/bin/sh
# Fetches real files into .deps/real for `check real`, each named x.LANGUAGE. All have a free license; none is kept in this repository.
set -eu
dir="$(cd "$(dirname "$0")/../.." && pwd)/.deps/real"
mkdir -p "$dir"
get() {
  [ -s "$dir/$1" ] && return
  curl -sSfL --retry 3 "https://raw.githubusercontent.com/$2" -o "$dir/$1.part"
  mv "$dir/$1.part" "$dir/$1"
}
get album.html twbs/bootstrap/v5.3.3/site/content/docs/5.3/examples/album/index.html
get h5bp.html h5bp/html5-boilerplate/v9.0.1/dist/index.html
get wpt.html web-platform-tests/wpt/merge_pr_46000/dom/nodes/Document-createElement.html
get redis.c redis/redis/7.2.4/src/server.c
get redis_h.c redis/redis/7.2.4/src/server.h
get curl.c curl/curl/curl-8_8_0/lib/url.c
get clang.cpp llvm/llvm-project/llvmorg-18.1.8/clang/lib/Lex/Lexer.cpp
get json.cpp nlohmann/json/v3.11.3/include/nlohmann/json.hpp
get leveldb.cpp google/leveldb/1.23/db/db_impl.cc
get strings.java spring-projects/spring-framework/v6.1.10/spring-core/src/main/java/org/springframework/util/StringUtils.java
get servlet.java spring-projects/spring-framework/v6.1.10/spring-webmvc/src/main/java/org/springframework/web/servlet/DispatcherServlet.java
get maps.java google/guava/v33.2.1/guava/src/com/google/common/collect/Maps.java
get sorted.csharp dotnet/runtime/v8.0.6/src/libraries/System.Collections/src/System/Collections/Generic/SortedSet.cs
get string.csharp dotnet/runtime/v8.0.6/src/libraries/System.Private.CoreLib/src/System/String.Manipulation.cs
get routing.csharp dotnet/aspnetcore/v8.0.6/src/Http/Routing/src/EndpointRoutingMiddleware.cs
get ci.yaml rust-lang/rust/1.80.0/src/ci/github-actions/jobs.yml
get circle.yaml facebook/react/v18.3.1/.circleci/config.yml
get conf.yaml prometheus/prometheus/v2.53.0/config/testdata/conf.good.yml
get join.sql postgres/postgres/REL_16_3/src/test/regress/sql/join.sql
get plpgsql.sql postgres/postgres/REL_16_3/src/test/regress/sql/plpgsql.sql
get views.sql postgres/postgres/REL_16_3/src/backend/catalog/system_views.sql
get scanner.typescript microsoft/TypeScript/v5.5.2/src/compiler/scanner.ts
get excalidraw.tsx excalidraw/excalidraw/v0.17.3/src/components/LayerUI.tsx
get lodash.javascript lodash/lodash/4.17.21/lodash.js
get grammar.json microsoft/vscode/1.90.0/extensions/typescript-basics/syntaxes/TypeScript.tmLanguage.json
get query.python django/django/5.0.6/django/db/models/query.py
get nvm.shellscript nvm-sh/nvm/v0.39.7/nvm.sh
get bootstrap.css twbs/bootstrap/v5.3.3/dist/css/bootstrap.css
get mixins.scss twbs/bootstrap/v5.3.3/scss/_variables.scss
get navbar.less twbs/bootstrap/v3.4.1/less/navbar.less
get react.markdown facebook/react/v18.3.1/CHANGELOG.md
get flags.rust BurntSushi/ripgrep/14.1.0/crates/core/flags/defs.rs
get server.go golang/go/go1.22.4/src/net/http/server.go
get search.vue vuejs/vitepress/v1.2.3/src/client/theme-default/components/VPLocalSearchBox.vue
get table.vue element-plus/element-plus/2.7.5/packages/components/table/src/table.vue
get nav.vue vuejs/vitepress/v1.2.3/src/client/theme-default/components/VPNavBar.vue
get chat.svelte huggingface/chat-ui/v0.9.1/src/lib/components/chat/ChatWindow.svelte
get message.svelte huggingface/chat-ui/v0.9.1/src/lib/components/chat/ChatMessage.svelte
get model.php laravel/framework/v11.11.0/src/Illuminate/Database/Eloquent/Model.php
get request.php symfony/symfony/v7.1.1/src/Symfony/Component/HttpFoundation/Request.php
get okhttp.kotlin square/okhttp/parent-4.12.0/okhttp/src/main/kotlin/okhttp3/OkHttpClient.kt
get channel.kotlin Kotlin/kotlinx.coroutines/1.8.1/kotlinx-coroutines-core/common/src/channels/BufferedChannel.kt
get session.swift Alamofire/Alamofire/5.9.1/Source/Core/Session.swift
get chain.swift apple/swift-algorithms/1.2.0/Sources/Algorithms/Chain.swift
get methods.ruby rails/rails/v7.1.3/activerecord/lib/active_record/relation/query_methods.rb
get mail.ruby mikel/mail/2.8.1/lib/mail/message.rb
get cargo.toml rust-lang/cargo/0.80.0/Cargo.toml
get ruff.toml astral-sh/ruff/v0.4.10/pyproject.toml
get buildkit.docker moby/buildkit/v0.14.1/Dockerfile
get lsp.lua neovim/neovim/v0.10.0/runtime/lua/vim/lsp/util.lua
get maven.xml apache/maven/maven-3.9.7/pom.xml
get mdx.mdx mdx-js/mdx/3.0.1/docs/docs/what-is-mdx.mdx
get head.astro withastro/starlight/@astrojs/starlight@0.24.0/packages/starlight/components/PageFrame.astro
