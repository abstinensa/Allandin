#!/usr/bin/env python3
"""Fail the build when the tree contains secrets or browser injection sinks."""

import re
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
POLICY = (
    "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; "
    "img-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; "
    "form-action 'none'"
)
CSP_TAG = f'<meta http-equiv="Content-Security-Policy" content="{POLICY}">'
REFERRER_TAG = '<meta name="referrer" content="no-referrer">'

TEXT_SUFFIXES = {
    ".html", ".js", ".css", ".md", ".txt", ".yml", ".yaml", ".json",
    ".py", ".env", ".svg", ".xml",
}
SKIP_DIRS = {".git"}
EMAIL_ALLOW = {
    # SIL OFL requires this copyright line to stay verbatim.
    "assets/fonts/OFL-cinzel-decorative.txt",
}

SECRET_PATTERNS = [
    (
        "private-key",
        re.compile(r"-----BEGIN (?:[A-Z0-9]+ )?PRIVATE KEY-----"),
        "Private key material is in the tree. Delete it and load the key from an environment variable. Rotate the key. This check does not print the value. History still has it until the owner rewrites history.",
    ),
    (
        "aws-access-key",
        re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
        "AWS access key id is in the tree. Remove it and read credentials from the environment. Rotate the key. This check does not print the value.",
    ),
    (
        "github-token",
        re.compile(r"\b(?:ghp_|gho_|ghu_|ghs_|ghr_|github_pat_)[A-Za-z0-9_]{20,}\b"),
        "GitHub token is in the tree. Remove it and use the environment or a CI secret. Revoke the token. This check does not print the value.",
    ),
    (
        "slack-token",
        re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}\b"),
        "Slack token is in the tree. Remove it and read the token from the environment. Rotate it. This check does not print the value.",
    ),
    (
        "google-api-key",
        re.compile(r"\bAIza[0-9A-Za-z\-_]{20,}\b"),
        "Google API key is in the tree. Remove it and read the key from the environment. Rotate it. This check does not print the value.",
    ),
    (
        "openai-key",
        re.compile(r"\bsk-[A-Za-z0-9]{20,}\b"),
        "API key with an sk- prefix is in the tree. Remove it and read the key from the environment. Rotate it. This check does not print the value.",
    ),
    (
        "stripe-key",
        re.compile(r"\b(?:sk|pk)_(?:live|test)_[A-Za-z0-9]{16,}\b"),
        "Stripe key is in the tree. Remove it and read the key from the environment. Rotate it. This check does not print the value.",
    ),
    (
        "connection-string",
        re.compile(r"(?i)\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp|mssql)://\S+"),
        "Database or broker connection string is in the tree. Remove it and read the URL from an environment variable. Rotate the password in it. This check does not print the value.",
    ),
    (
        "assigned-secret",
        re.compile(
            r"(?i)\b(?:password|passwd|secret|api[_-]?key|apikey|access[_-]?token)\b"
            r"\s*[:=]\s*['\"][^'\"]{6,}['\"]"
        ),
        "A password, token, or API key is assigned in the tree. Remove the literal and read it from an environment variable. Rotate it. This check does not print the value.",
    ),
    (
        "jwt",
        re.compile(r"\beyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{8,}\b"),
        "JWT is in the tree. Remove it. JWTs are credentials. This check does not print the value.",
    ),
    (
        "bearer-token",
        re.compile(r"(?i)\bBearer\s+[A-Za-z0-9\-._~+/]{16,}={0,2}"),
        "Bearer token is in the tree. Remove it and read the token from the environment. Rotate it. This check does not print the value.",
    ),
]

EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b")
SINK_RE = re.compile(
    r"\binnerHTML\b|\bouterHTML\b|insertAdjacentHTML\s*\(|document\.write\s*\(|"
    r"\beval\s*\(|\bnew\s+Function\s*\(|"
    r"\bset(?:Timeout|Interval)\s*\(\s*['\"`]"
)
REMOTE_RE = re.compile(
    r"(?i)(?:<(?:script|link)\b[^>]*(?:src|href)\s*=\s*['\"](?:https?:)?//)"
    r"|(?:url\(\s*['\"]?(?:https?:)?//)"
    r"|(?:@import\s+(?:url\(\s*)?['\"]?(?:https?:)?//)"
)
SCRIPT_TAG_RE = re.compile(r"(?i)<script\b([^>]*)>")
SCRIPT_SRC_RE = re.compile(r"(?i)\bsrc\s*=\s*['\"]([^'\"]+)['\"]")
RELATIVE_SRC_RE = re.compile(r"^(?:\.\./)*[A-Za-z0-9_./-]+$")
HANDLER_RE = re.compile(r"(?i)\son[a-z]+\s*=")
STYLE_ATTR_RE = re.compile(r"(?i)\sstyle\s*=")
JS_URL_RE = re.compile(r"(?i)javascript\s*:")
SENSITIVE_NAME_RE = re.compile(
    r"(?i)(?:^|/)\.env(?:\.|$)|(?:^|/)(?:id_rsa|id_ed25519|credentials)(?:\.|$)|"
    r"\.(?:pem|p12|pfx|key)$"
)

SINK_MESSAGE = (
    "This parses a string as code or HTML. A score, name, or query that later "
    "contains markup becomes an injection. Use textContent, createElement, and "
    "replaceChildren, and call functions directly instead of eval or a string timer."
)
REMOTE_MESSAGE = (
    "This loads a script, stylesheet, or font from another host. That host can "
    "change what the page runs. Self-host the file under assets/ and keep the "
    "Content-Security-Policy limited to 'self'."
)


class Finding:
    def __init__(self, path, line, message):
        self.path = path
        self.line = line
        self.message = message


def rel(root, path):
    return path.relative_to(root).as_posix()


def scan_file(root, path):
    found = []
    display = rel(root, path)
    if SENSITIVE_NAME_RE.search(display):
        found.append(Finding(
            display, 1,
            "Sensitive filename. Do not commit env files or private keys. "
            "Read secrets from the environment. If this value was real, rotate it.",
        ))
    if path.suffix.lower() not in TEXT_SUFFIXES and path.name != ".env":
        return found
    data = path.read_bytes()
    if b"\0" in data:
        return found
    text = data.decode("utf-8", errors="replace")
    lines = text.splitlines()
    is_markup = path.suffix.lower() in {".html", ".css", ".js"}

    if path.suffix.lower() == ".html":
        if CSP_TAG not in text:
            found.append(Finding(
                display, 1,
                "Missing the repository Content-Security-Policy. Without it the "
                "browser will still run injected inline scripts and open connections. "
                f"Use exactly: {CSP_TAG}",
            ))
        if REFERRER_TAG not in text:
            found.append(Finding(
                display, 1,
                "Missing referrer policy. Add "
                f"{REFERRER_TAG} so navigations do not send the full URL.",
            ))
        for match in SCRIPT_TAG_RE.finditer(text):
            attrs = match.group(1)
            src = SCRIPT_SRC_RE.search(attrs)
            line = text[:match.start()].count("\n") + 1
            if not src:
                found.append(Finding(
                    display, line,
                    "Inline <script> block. script-src 'self' does not allow it, "
                    "and injected inline scripts would run if the policy were loosened. "
                    "Move the code to assets/js and reference that file.",
                ))
            elif not RELATIVE_SRC_RE.match(src.group(1)):
                found.append(Finding(
                    display, line,
                    f"Script src {src.group(1)!r} is not a relative path on this site. "
                    "script-src 'self' only loads our own files. Put the script under assets/js.",
                ))

    for number, line in enumerate(lines, 1):
        if is_markup and SINK_RE.search(line):
            found.append(Finding(display, number, SINK_MESSAGE))
        if is_markup and REMOTE_RE.search(line):
            found.append(Finding(display, number, REMOTE_MESSAGE))
        if is_markup and JS_URL_RE.search(line):
            found.append(Finding(
                display, number,
                "javascript: URL. It runs script from an attribute. Use a button and addEventListener.",
            ))
        if path.suffix.lower() == ".html" and HANDLER_RE.search(line):
            found.append(Finding(
                display, number,
                "Inline event handler. It is inline script, so the Content-Security-Policy "
                "blocks it, and an injected handler would run code. Bind with addEventListener in assets/js.",
            ))
        if path.suffix.lower() == ".html" and STYLE_ATTR_RE.search(line):
            found.append(Finding(
                display, number,
                "Inline style attribute. style-src 'self' blocks it. Put the rule in assets/css.",
            ))
        for name, pattern, message in SECRET_PATTERNS:
            if pattern.search(line):
                found.append(Finding(display, number, message))
        if display not in EMAIL_ALLOW and EMAIL_RE.search(line):
            found.append(Finding(
                display, number,
                "Email address in the tree. Remove personal contact details. "
                "The address stays in git history until the owner rewrites history. "
                "This check does not print the address.",
            ))
    return found


def scan_tree(root):
    found = []
    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        if any(part in SKIP_DIRS for part in path.parts):
            continue
        found.extend(scan_file(root, path))
    return found


def self_test():
    errors = []
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        clean = root / "clean.html"
        clean.write_text(
            "<!DOCTYPE html>\n<html><head>\n"
            f"{CSP_TAG}\n{REFERRER_TAG}\n"
            '<link rel="stylesheet" href="assets/fonts.css">\n'
            "</head><body>\n"
            '<script src="assets/js/main.js"></script>\n'
            "</body></html>\n",
            encoding="utf-8",
        )
        (root / "assets/js").mkdir(parents=True)
        (root / "assets/js/main.js").write_text(
            "document.getElementById('startBtn').addEventListener('click', start);\n",
            encoding="utf-8",
        )
        if scan_tree(root):
            errors.append("clean fixture was flagged")

        cases = {
            "sink.js": "el.innerHTML = name;\n",
            "eval.js": "eval(code);\n",
            "handler.html": (
                f"{CSP_TAG}\n{REFERRER_TAG}\n"
                '<button onclick="start()"></button>\n'
            ),
            "inline.html": (
                f"{CSP_TAG}\n{REFERRER_TAG}\n<script>start();</script>\n"
            ),
            "remote.html": (
                f"{CSP_TAG}\n{REFERRER_TAG}\n"
                '<script src="https://example.invalid/app.js"></script>\n'
            ),
            "bare.html": "<html><body>hei</body></html>\n",
            "key.txt": "-----BEGIN " + "PRIVATE KEY-----\n",
            "aws.txt": "AKIA" + "IOSFODNN7EXAMPLE" + "\n",
            "token.txt": "ghp_" + ("a" * 36) + "\n",
            "db.txt": "postgres" + "://user:secret@localhost/db\n",
            "mail.txt": "contact@" + "example.com\n",
        }
        for name, body in cases.items():
            path = root / name
            path.write_text(body, encoding="utf-8")
            hits = scan_file(root, path)
            if not hits:
                errors.append(f"missed {name}")
            path.unlink()
    return errors


def main():
    errors = self_test()
    if errors:
        print("security-check: the scanner's own fixtures failed, so this result is not trustworthy.")
        for error in errors:
            print(f"  {error}")
        return 1
    findings = scan_tree(ROOT)
    if not findings:
        print("security-check: no secrets or injection sinks in the tree.")
        return 0
    print(f"security-check: {len(findings)} problem(s).")
    for finding in findings:
        print(f"{finding.path}:{finding.line}: {finding.message}")
    return 1


if __name__ == "__main__":
    sys.exit(main())
