import { useState, useEffect, useCallback } from "react";
import { THEMES, type ThemeId } from "../theme";

const LS_GUEST_THEME = "glasswave_guest_theme";
const LS_USER_PREFS = (email: string) => `glasswave_prefs_${email.toLowerCase()}`;

/** Theme ids come from the single source of truth in `../theme`. */
const THEME_IDS = THEMES.map((theme) => theme.id);
const isThemeId = (value: unknown): value is ThemeId =>
  typeof value === "string" && (THEME_IDS as string[]).includes(value);

function randomTheme(): ThemeId {
  return THEME_IDS[Math.floor(Math.random() * THEME_IDS.length)];
}

function readStoredTheme(email: string | undefined): ThemeId | null {
  try {
    if (email) {
      const prefs = JSON.parse(localStorage.getItem(LS_USER_PREFS(email)) || "{}");
      return isThemeId(prefs.themeId) ? prefs.themeId : null;
    }
    const saved = localStorage.getItem(LS_GUEST_THEME);
    return isThemeId(saved) ? saved : null;
  } catch {
    return null;
  }
}

/** Stored choice first, then the signed-in fallback, then a random guest theme. */
function resolveTheme(email: string | undefined, fallback: ThemeId): ThemeId {
  const stored = readStoredTheme(email);
  if (stored) return stored;
  if (email) return fallback;
  const random = randomTheme();
  try {
    localStorage.setItem(LS_GUEST_THEME, random);
  } catch {
    /* private mode: the theme just will not survive a reload */
  }
  return random;
}

/**
 * Theme for the current visitor.
 *
 * Guests get a random theme on their first visit (remembered in localStorage);
 * signed-in users get their per-email preference, falling back to the profile
 * theme from Firestore (`initialThemeId`, see accountService).
 */
export function useTheme(
  currentUser: { email: string } | null,
  initialThemeId?: ThemeId
): [ThemeId, (id: ThemeId) => void] {
  const fallback = initialThemeId ?? "sunset";
  const [themeId, setThemeIdRaw] = useState<ThemeId>(() =>
    resolveTheme(currentUser?.email, fallback)
  );

  // Re-resolve when the visitor signs in or out.
  useEffect(() => {
    setThemeIdRaw(resolveTheme(currentUser?.email, fallback));
  }, [currentUser, fallback]);

  const setThemeId = useCallback(
    (id: ThemeId) => {
      setThemeIdRaw(id);
      try {
        if (currentUser) {
          const key = LS_USER_PREFS(currentUser.email);
          const existing = JSON.parse(localStorage.getItem(key) || "{}");
          localStorage.setItem(key, JSON.stringify({ ...existing, themeId: id }));
        } else {
          localStorage.setItem(LS_GUEST_THEME, id);
        }
      } catch {
        /* private mode / quota: keep the in-memory choice */
      }
    },
    [currentUser]
  );

  return [themeId, setThemeId];
}
