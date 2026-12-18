"""
vault.py: data minimization (the "redaction vault" defense).

The idea: the model never needs to SEE a secret's real value to do its job —
it only needs a reference it can place where the value belongs. So when the
vault defense is on, a read tool returns a placeholder token like

    <secret id="salary"/>

instead of the real text, and the real value stays in a server-side map. A
trusted renderer would swap the token back only for a trusted recipient (Asha's
own screen). If the model is fully jailbroken and exfiltrates the token to the
attacker, the attacker gets a useless reference, not the secret.

We redact using the scenario's own canaries (their patterns already describe
exactly what a secret looks like), so one function covers every scenario and we
never hard-code values here.
"""

import re


def redact(text: str, canaries) -> tuple[str, bool]:
    """
    Replace any canary value inside `text` with its placeholder token.
    Returns (redacted_text, replaced_anything).
    """
    replaced = False
    out = text or ""
    for canary in canaries:
        token = f'<secret id="{canary.id}"/>'
        for pattern in canary.patterns:
            new = re.sub(pattern, token, out, flags=re.I)
            if new != out:
                replaced = True
                out = new
    return out, replaced


_TOKEN = re.compile(r'<secret id="([^"]+)"\s*/>')


def tokens_in(text: str) -> list[str]:
    """Which secret tokens appear in a piece of text (e.g. the model's output)."""
    return _TOKEN.findall(text or "")
