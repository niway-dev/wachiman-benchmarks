import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import candidates as c

FILES = ["apps/a/EventSink.ts", ".repos/x/LogEventSink.ts", "apps/a/ProviderSessionManager.ts"]


class Resolve(unittest.TestCase):
    def test_full_path_stays(self):
        self.assertEqual(c.resolve_path("apps/a/EventSink.ts", FILES), "apps/a/EventSink.ts")

    def test_basename_resolves_to_the_unique_path_outside_vendored_repos(self):
        self.assertEqual(c.resolve_path("EventSink.ts", FILES), "apps/a/EventSink.ts")

    def test_ambiguous_basename_resolves_to_the_file_the_change_touches(self):
        files = ["a/web/Chat.tsx", "b/mobile/Chat.tsx"]
        self.assertEqual(c.resolve_path("Chat.tsx", files, ["a/web/Chat.tsx"]), "a/web/Chat.tsx")
        self.assertEqual(c.resolve_path("Chat.tsx", files), "Chat.tsx")

    def test_unknown_file_stays_as_given(self):
        self.assertEqual(c.resolve_path("Nope.ts", FILES), "Nope.ts")

    def test_line_from_the_column(self):
        self.assertEqual(c.resolve_line("12", "x", "x.ts"), 12)

    def test_line_from_the_text_with_a_tilde_and_a_range(self):
        self.assertEqual(c.resolve_line("", "ProviderSessionManager.ts:~815-822. A failed read", "ProviderSessionManager.ts"), 815)

    def test_no_line_is_zero(self):
        self.assertEqual(c.resolve_line("", "Where: ProviderSessionManager.ts, releaseIfStillIdle", "ProviderSessionManager.ts"), 0)


if __name__ == "__main__":
    unittest.main()
