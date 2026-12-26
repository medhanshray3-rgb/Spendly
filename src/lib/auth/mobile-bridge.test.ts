import assert from "node:assert/strict"
import test from "node:test"
import { getMobileAuthBridge, MOBILE_APP_CALLBACK_URL } from "./mobile-bridge.ts"

function at(pathname: string, search = "", hash = "") {
  return { pathname, search, hash }
}

test("home page with a PKCE code becomes an app deep link", () => {
  const bridge = getMobileAuthBridge(at("/", "?code=abc123"))
  assert.ok(bridge)
  assert.equal(bridge.target, `${MOBILE_APP_CALLBACK_URL}?code=abc123`)
  assert.equal(bridge.errorMessage, null)
})

test("cancelled Google sign-in is handed to the app with a cancel message", () => {
  const bridge = getMobileAuthBridge(
    at("/", "?error=access_denied&error_description=User+denied+access")
  )
  assert.ok(bridge)
  assert.match(bridge.target, /^com\.spendly\.app:\/\/login-callback\?/)
  assert.equal(bridge.errorMessage, "Google sign-in was cancelled.")
})

test("failed Google sign-in is handed to the app with an error message", () => {
  const bridge = getMobileAuthBridge(
    at("/", "?error_code=server_error&error_description=Something+went+wrong")
  )
  assert.ok(bridge)
  assert.equal(bridge.errorMessage, "Google sign-in could not finish. Try again.")
})

test("website auth paths and unrelated home queries are not touched", () => {
  assert.equal(getMobileAuthBridge(at("/app", "?code=abc")), null)
  assert.equal(getMobileAuthBridge(at("/login", "?code=abc")), null)
  assert.equal(getMobileAuthBridge(at("/join/token", "?code=abc")), null)
  assert.equal(getMobileAuthBridge(at("/", "?utm_source=phone")), null)
  assert.equal(getMobileAuthBridge(at("/", "?error=other")), null)
})

test("website hash results on the home page stay with the website", () => {
  assert.equal(
    getMobileAuthBridge(at("/", "", "#access_token=t&refresh_token=r")),
    null
  )
})
