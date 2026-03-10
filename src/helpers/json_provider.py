"""
Custom JSON Provider para Flask.
Serializa timedelta, date, datetime y Decimal correctamente.
"""
from flask.json.provider import DefaultJSONProvider
from datetime import timedelta, date, datetime
from decimal import Decimal


class CustomJSONProvider(DefaultJSONProvider):
    def default(self, o):
        if isinstance(o, timedelta):
            total = int(o.total_seconds())
            h, remainder = divmod(total, 3600)
            m, s = divmod(remainder, 60)
            return f"{h:02}:{m:02}:{s:02}"
        if isinstance(o, (date, datetime)):
            return o.isoformat()
        if isinstance(o, Decimal):
            return float(o)
        return super().default(o)
