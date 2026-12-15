import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "@/context/AuthContext";

afterEach(() => {
  vi.unstubAllGlobals();
  history.replaceState(null, "", "/");
});

it.each(["#token=fixture", "?token=fixture"])("restores the verified callback and clears its URL (%s)", async suffix => {
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
  });
  history.replaceState(null, "", "/auth/callback" + suffix);
  const user = { id: "account", email: "seller@example.test", role: "user" };
  const request = vi.fn(async () => {
    expect(location.pathname + location.search + location.hash).toBe("/auth/callback");
    return Response.json(user);
  });
  vi.stubGlobal("fetch", request);
  const { result } = renderHook(useAuth, { wrapper: AuthProvider });
  await waitFor(() => expect(result.current.loading).toBe(false));
  await act(async () => { expect(await result.current.handleGoogleCallback()).toBe(true); });
  expect(request).toHaveBeenCalledWith(expect.stringMatching(/\/auth\/me$/), { headers: { Authorization: "Bearer fixture" } });
  expect(result.current.user).toEqual(user);
});
