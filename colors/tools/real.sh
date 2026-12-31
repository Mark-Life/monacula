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
