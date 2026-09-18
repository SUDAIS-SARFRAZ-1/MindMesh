import re
import spacy
from typing import Tuple

try:
    nlp = spacy.load("en_core_web_sm")
    SPACY_AVAILABLE = True
    print("[PIIRedactor] spaCy model loaded.")
except OSError:
    SPACY_AVAILABLE = False
    print("[PIIRedactor] WARNING: spaCy model not found.")
    print("              Fix: python -m spacy download en_core_web_sm")


def _regex_redact(text: str) -> Tuple[str, int]:
    """Apply regex-based PII redaction. Returns (text, count)."""
    count = 0
    patterns = [
        # Pakistani phone numbers
        (r'(\+92|0092|0)?[\s.-]?3\d{2}[\s.-]?\d{7}', '[PHONE_REDACTED]'),
        # General international phones
        (r'\b\+?[1-9]\d{7,14}\b', '[PHONE_REDACTED]'),
        # Email addresses
        (r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b', '[EMAIL_REDACTED]'),
        # CNIC (Pakistani national ID)
        (r'\b\d{5}-\d{7}-\d\b', '[CNIC_REDACTED]'),
        # Credit card numbers
        (r'\b(?:\d{4}[\s-]?){3}\d{4}\b', '[CARD_REDACTED]'),
    ]
    for pattern, replacement in patterns:
        found = re.findall(pattern, text)
        count += len(found)
        text = re.sub(pattern, replacement, text)
    return text, count


def _nlp_redact(text: str) -> Tuple[str, int]:
    """Use spaCy NER to redact PERSON entity names."""
    if not SPACY_AVAILABLE:
        return text, 0
    doc = nlp(text)
    count = 0
    replacements = [
        (ent.start_char, ent.end_char)
        for ent in doc.ents if ent.label_ == "PERSON"
    ]
    for start, end in sorted(replacements, reverse=True):
        text = text[:start] + '[NAME_REDACTED]' + text[end:]
        count += 1
    return text, count


def redact_pii(text: str) -> dict:
    """
    Full PII redaction pipeline:
    1. Regex patterns (phones, emails, CNIC, cards)
    2. NLP named entity recognition (person names)
    """
    text, regex_count = _regex_redact(text)
    text, nlp_count = _nlp_redact(text)
    total = regex_count + nlp_count
    return {
        "redacted_text": text,
        "total_redactions": total,
        "pii_detected": total > 0
    }