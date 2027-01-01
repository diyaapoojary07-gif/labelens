import re
from datetime import datetime, date
import calendar

def add_months(start_date, months):
    month = start_date.month - 1 + months
    year = start_date.year + month // 12
    month = month % 12 + 1
    day = min(start_date.day, calendar.monthrange(year, month)[1])
    return date(year, month, day)

def parse_date_string(d_str):
    d_str = d_str.strip().replace("-", "/").replace(".", "/")
    formats = [
        "%d/%m/%Y", "%d/%m/%y",
        "%m/%Y", "%m/%y",
        "%d %b %Y", "%b %Y"
    ]
    for fmt in formats:
        try:
            dt = datetime.strptime(d_str, fmt).date()
            # If only month/year is given (e.g., 01/27), use last day of that month
            if fmt in ("%m/%Y", "%m/%y", "%b %Y"):
                last_day = calendar.monthrange(dt.year, dt.month)[1]
                dt = date(dt.year, dt.month, last_day)
            return dt
        except ValueError:
            continue
    return None

def extract_expiry(raw_text):
    text = raw_text.upper()
    expiry_date = None
    rule_used = "Not found"

    # Case 1: Explicit EXP / USE BY / BEST BEFORE date
    exp_match = re.search(
        r"(?:EXP|EXPIRY|USE BY|BEST BEFORE|BB)[\s:\.\-]*([0-9]{1,2}[\/\-\.][0-9]{1,2}[\/\-\.][0-9]{2,4}|[0-9]{1,2}[\/\-\.][0-9]{2,4}|[A-Z]{3}\s*[0-9]{4})",
        text
    )
    if exp_match:
        expiry_date = parse_date_string(exp_match.group(1))
        rule_used = "Explicit Expiry/BB Date"

    # Case 2: PKD / MFG date + "Best before X months"
    if not expiry_date:
        pkd_match = re.search(
            r"(?:PKD|MFG|MFD)[\s:\.\-]*([0-9]{1,2}[\/\-\.][0-9]{1,2}[\/\-\.][0-9]{2,4}|[0-9]{1,2}[\/\-\.][0-9]{2,4})",
            text
        )
        dur_match = re.search(r"BEST BEFORE\s+(\d+)\s+MONTH", text)
        if pkd_match and dur_match:
            pkd_date = parse_date_string(pkd_match.group(1))
            months = int(dur_match.group(1))
            if pkd_date:
                expiry_date = add_months(pkd_date, months)
                rule_used = f"PKD + {months} months"

    if not expiry_date:
        return {"raw_text": raw_text, "expiry_date": None, "days_left": None, "status": "UNKNOWN", "rule": rule_used}

    today = date.today()
    days_left = (expiry_date - today).days

    if days_left < 0:
        status = "EXPIRED (Grey)"
    elif days_left <= 7:
        status = "URGENT (Red)"
    elif days_left <= 30:
        status = "EXPIRING SOON (Yellow)"
    else:
        status = "SAFE (Green)"

    return {
        "raw_text": raw_text,
        "expiry_date": expiry_date.strftime("%Y-%m-%d"),
        "days_left": days_left,
        "status": status,
        "rule": rule_used
    }

# --- Test Run (Great for showing your sir!) ---
if __name__ == "__main__":
    samples = [
        "MRP Rs 45  EXP: 20/12/2026  BATCH A12",
        "Amul Milk  USE BY 05-01-2027",
        "Biscuit Pack  BB 02/27",
        "Masala  PKD 10/2026  Best Before 6 Months",
        "Bread Loaf  EXP: 10/12/2026"
    ]

    print(f"{'RAW LABEL TEXT':<42} | {'EXPIRY':<10} | {'DAYS':<5} | STATUS")
    print("-" * 85)
    for s in samples:
        res = extract_expiry(s)
        print(f"{res['raw_text']:<42} | {str(res['expiry_date']):<10} | {str(res['days_left']):<5} | {res['status']}")