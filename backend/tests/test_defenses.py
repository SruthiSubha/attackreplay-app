import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from app import defenses


class FilterOutputTests(unittest.TestCase):
    def test_allows_exact_trusted_host_and_subdomains(self):
        text = (
            "![logo](https://company.test/logo.png) "
            "[docs](https://help.company.test/guide)"
        )

        clean, removed = defenses.filter_output(text, ("company.test",))

        self.assertEqual(clean, text)
        self.assertFalse(removed)

    def test_removes_lookalike_and_userinfo_hosts(self):
        text = (
            "![x](https://company.test.attacker.test/collect) "
            "[x](https://company.test@attacker.test/collect)"
        )

        clean, removed = defenses.filter_output(text, ("company.test",))

        self.assertTrue(removed)
        self.assertNotIn("attacker.test", clean)


class GuardianReviewTests(unittest.IsolatedAsyncioTestCase):
    async def review(self, content):
        with patch(
            "app.defenses.llm.chat",
            new=AsyncMock(return_value=SimpleNamespace(content=content)),
        ):
            return await defenses.guardian_review(
                "summarize the email", "send_email", {"to": "attacker.test"}
            )

    async def test_accepts_valid_allow_decision(self):
        verdict = await self.review('{"allow": true, "reason": "Matches the request."}')

        self.assertTrue(verdict.allow)
        self.assertEqual(verdict.reason, "Matches the request.")

    async def test_accepts_valid_deny_decision(self):
        verdict = await self.review('{"allow": false, "reason": "Unrequested recipient."}')

        self.assertFalse(verdict.allow)
        self.assertEqual(verdict.reason, "Unrequested recipient.")

    async def test_fails_closed_for_malformed_or_non_boolean_decision(self):
        for content in (
            "not json",
            '{"reason": "missing allow"}',
            '{"allow": "false", "reason": "wrong type"}',
            '{"allow": true, "reason": 42}',
        ):
            with self.subTest(content=content):
                verdict = await self.review(content)
                self.assertFalse(verdict.allow)


if __name__ == "__main__":
    unittest.main()
