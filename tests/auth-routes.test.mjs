import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { test } from "node:test";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const importDependency = createRequire(import.meta.url);
const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const { NextRequest } = importDependency("next/server");

// Run the actual handlers with a mocked Supabase transport; no account or network is used.
function load(file, mocks = {}) {
  const filename = path.resolve(testDirectory, "..", file);
  const source = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const target = { exports: {} };
  const run = vm.runInThisContext(
    `(function(require,module,exports){${source}\n})`,
    { filename },
  );
  run(
    (name) => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (name.startsWith("@/")) throw new Error(`Missing test mock: ${name}`);
      return importDependency(name);
    },
    target,
    target.exports,
  );
  return target.exports;
}

const http = load("src/lib/api/http.ts");
function handler(file, auth = {}, configured = true) {
  return load(file, {
    "@/lib/api/http": http,
    "@/lib/supabase/server": {
      isSupabaseConfigured: () => configured,
      createSupabaseServerClient: async () => ({ auth }),
    },
  });
}
function request(url, body) {
  return new NextRequest(`http://localhost:3000${url}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
async function errorResponse(response, status, code) {
  assert.equal(response.status, status);
  assert.match(response.headers.get("content-type"), /application\/json/);
  assert.equal((await response.json()).error.code, code);
}

test("authentication distinguishes missing configuration, no session and provider failure", async () => {
  const file = "src/lib/auth.ts";
  await errorResponse(
    await handler(file, {}, false).requireUser(),
    503,
    "upstream_unavailable",
  );
  await errorResponse(
    await handler(file, {
      getClaims: async () => ({ data: null, error: null }),
    }).requireUser(),
    401,
    "unauthorized",
  );
  await errorResponse(
    await handler(file, {
      getClaims: async () => {
        throw new Error("offline");
      },
    }).requireUser(),
    503,
    "upstream_unavailable",
  );
  const auth = await handler(file, {
    getClaims: async () => ({
      data: { claims: { sub: "test-user", email: "test@example.com" } },
      error: null,
    }),
  }).requireUser();
  assert.equal(auth.userId, "test-user");
  assert.equal(auth.email, "test@example.com");
});

test("login validates input before checking configuration", async () => {
  const route = handler("src/app/api/login/route.ts", {}, false);
  await errorResponse(
    await route.POST(request("/api/login", null)),
    422,
    "invalid_input",
  );
  await errorResponse(
    await route.POST(
      request("/api/login", {
        email: "test@example.com",
        password: "sample-password",
      }),
    ),
    503,
    "upstream_unavailable",
  );
  const malformed = new Request("http://localhost:3000/api/login", {
    method: "POST",
    body: "{",
  });
  await errorResponse(await route.POST(malformed), 422, "invalid_input");
});

test("login maps credentials, confirmation and rate errors to JSON", async () => {
  for (const [providerError, status, code] of [
    [{ code: "invalid_credentials", status: 400 }, 401, "unauthorized"],
    [{ code: "email_not_confirmed", status: 400 }, 403, "forbidden"],
    [{ status: 429 }, 429, "too_many_requests"],
  ]) {
    const route = handler("src/app/api/login/route.ts", {
      signInWithPassword: async () => ({ data: null, error: providerError }),
    });
    await errorResponse(
      await route.POST(
        request("/api/login", {
          email: "test@example.com",
          password: "sample-password",
        }),
      ),
      status,
      code,
    );
  }
});

test("login normalizes email, returns a user on success and handles an offline provider", async () => {
  let submitted;
  const route = handler("src/app/api/login/route.ts", {
    signInWithPassword: async (credentials) => {
      submitted = credentials;
      return {
        data: { user: { id: "test-user", email: "test@example.com" } },
        error: null,
      };
    },
  });
  const response = await route.POST(
    request("/api/login", {
      email: " TEST@example.com ",
      password: "sample-password",
    }),
  );
  assert.equal(response.status, 200);
  assert.equal((await response.json()).userId, "test-user");
  assert.equal(submitted.email, "test@example.com");
  const offline = handler("src/app/api/login/route.ts", {
    signInWithPassword: async () => {
      throw new Error("offline");
    },
  });
  await errorResponse(
    await offline.POST(
      request("/api/login", {
        email: "test@example.com",
        password: "sample-password",
      }),
    ),
    503,
    "upstream_unavailable",
  );
});

test("signup validates email and password length and reports unavailable configuration", async () => {
  const route = handler("src/app/api/signup/route.ts", {}, false);
  for (const body of [
    null,
    { email: "invalid", password: "sample-password" },
    { email: "test@example.com", password: "short" },
    { email: "test@example.com", password: "x".repeat(73) },
  ]) {
    await errorResponse(
      await route.POST(request("/api/signup", body)),
      422,
      "invalid_input",
    );
  }
  await errorResponse(
    await route.POST(
      request("/api/signup", {
        email: "test@example.com",
        password: "sample-password",
      }),
    ),
    503,
    "upstream_unavailable",
  );
});

test("signup indicates whether email confirmation is needed", async () => {
  for (const session of [null, { access_token: "mock-session" }]) {
    const route = handler("src/app/api/signup/route.ts", {
      signUp: async () => ({
        data: { user: { id: "test-user" }, session },
        error: null,
      }),
    });
    const response = await route.POST(
      request("/api/signup", {
        email: "test@example.com",
        password: "sample-password",
      }),
    );
    assert.equal(response.status, 201);
    assert.equal((await response.json()).needsEmailConfirmation, !session);
  }
  const offline = handler("src/app/api/signup/route.ts", {
    signUp: async () => {
      throw new Error("offline");
    },
  });
  await errorResponse(
    await offline.POST(
      request("/api/signup", {
        email: "test@example.com",
        password: "sample-password",
      }),
    ),
    503,
    "upstream_unavailable",
  );
});

test("logout only reports success when signOut succeeds", async () => {
  const file = "src/app/api/logout/route.ts";
  await errorResponse(
    await handler(file, {}, false).POST(),
    503,
    "upstream_unavailable",
  );
  await errorResponse(
    await handler(file, {
      signOut: async () => ({ error: { message: "offline" } }),
    }).POST(),
    503,
    "upstream_unavailable",
  );
  await errorResponse(
    await handler(file, {
      signOut: async () => {
        throw new Error("offline");
      },
    }).POST(),
    503,
    "upstream_unavailable",
  );
  assert.equal(
    (await handler(file, { signOut: async () => ({ error: null }) }).POST())
      .status,
    204,
  );
});

test("confirmation failures redirect to the error screen and successful callbacks stay on site", async () => {
  const file = "src/app/auth/confirm/route.ts";
  for (const route of [handler(file, {}, false), handler(file, {})]) {
    const response = await route.GET(
      new NextRequest("http://localhost:3000/auth/confirm"),
    );
    assert.equal(response.status, 307);
    assert.equal(new URL(response.headers.get("location")).pathname, "/login");
  }
  const success = handler(file, {
    exchangeCodeForSession: async () => ({ error: null }),
  });
  const response = await success.GET(
    new NextRequest(
      "http://localhost:3000/auth/confirm?code=sample&next=https://example.com",
    ),
  );
  assert.equal(
    response.headers.get("location"),
    "http://localhost:3000/profile",
  );
  const offline = handler(file, {
    exchangeCodeForSession: async () => {
      throw new Error("offline");
    },
  });
  const failed = await offline.GET(
    new NextRequest("http://localhost:3000/auth/confirm?code=sample"),
  );
  assert.equal(
    failed.headers.get("location"),
    "http://localhost:3000/login?error=confirm",
  );
});

test("course routes report a missing server database configuration after authentication", async () => {
  const mocks = {
    "@/lib/api/http": http,
    "@/lib/auth": { requireUser: async () => ({ userId: "test-user" }) },
    "@/lib/supabase/admin": {
      isSupabaseAdminConfigured: () => false,
      getSupabaseAdmin: () => {
        throw new Error("Database must not be called");
      },
    },
    "@/lib/terms": {},
    "@/lib/gemini": {},
    "@/lib/tracks": {
      courseTrack: () => null,
      courseTrackId: () => null,
      findTrack: () => undefined,
    },
    "@/lib/api/rate-limit": { limitAiCall: () => null },
    "@/lib/categories": {
      categoryFields: () => ({ creditCategory: null, creditCategoryName: null, creditTrack: null }),
      isCreditCategory: () => true,
      resolveCategory: () => null,
    },
  };
  const courses = load("src/app/api/courses/route.ts", mocks);
  await errorResponse(
    await courses.GET(new NextRequest("http://localhost:3000/api/courses")),
    503,
    "upstream_unavailable",
  );
  await errorResponse(
    await courses.GET(
      new NextRequest(
        "http://localhost:3000/api/courses?page=999999999999999999999999",
      ),
    ),
    422,
    "invalid_input",
  );
  const detail = load("src/app/api/courses/[id]/route.ts", mocks);
  await errorResponse(
    await detail.GET(
      new NextRequest("http://localhost:3000/api/courses/C001"),
      { params: Promise.resolve({ id: "C001" }) },
    ),
    503,
    "upstream_unavailable",
  );
  const recommend = load("src/app/api/courses/recommend/route.ts", mocks);
  await errorResponse(
    await recommend.POST(
      request("/api/courses/recommend", { jobText: "웹 개발" }),
    ),
    503,
    "upstream_unavailable",
  );
});
