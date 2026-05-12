from app.api import api_blueprint
from flask import jsonify, request
from app.models import Money, DEFAULT_MONTHS
from datetime import datetime
from sqlalchemy import extract


def parse_month_year():
    month = request.args.get('month')
    if month is not None:
        try:
            month = int(month)
        except (TypeError, ValueError):
            month = None
    try:
        year = int(request.args.get('year', datetime.utcnow().year))
    except (TypeError, ValueError):
        year = datetime.utcnow().year
    return month, year


@api_blueprint.route('/getData')
def getData():
    mode = request.args.get('mode', 'monthly')
    month, year = parse_month_year()
    if mode == 'yearly':
        return jsonify(Money.fetch_yearly(year))
    if month is None:
        month = DEFAULT_MONTHS
    return jsonify(Money.fetch_data(month, year))


@api_blueprint.route('/records')
def get_records():
    month, year = parse_month_year()
    query = Money.query.filter(extract('year', Money.date) == year)
    if month is not None:
        query = query.filter(extract('month', Money.date) == month)
    records = query.order_by(Money.date.asc()).all()
    return jsonify([record.to_dict() for record in records])


@api_blueprint.route('/record', methods=['POST'])
def create_record():
    payload = request.get_json(silent=True) or {}
    record_type = payload.get('type')
    amount = payload.get('amount', 0) or 0
    date_value = payload.get('date')

    if record_type not in {'income', 'outcome'}:
        return jsonify({'error': 'Type must be income or outcome.'}), 400

    try:
        amount = int(amount)
    except (TypeError, ValueError):
        return jsonify({'error': 'Amount must be an integer.'}), 400

    if amount <= 0:
        return jsonify({'error': 'Amount must be greater than zero.'}), 400

    if date_value:
        try:
            date_obj = datetime.strptime(date_value, '%Y-%m-%d')
        except ValueError:
            return jsonify({'error': 'Date must be in YYYY-MM-DD format.'}), 400
    else:
        date_obj = datetime.utcnow()

    income = amount if record_type == 'income' else 0
    outcome = amount if record_type == 'outcome' else 0

    record = Money(income=income, outcome=outcome, date=date_obj)
    record.save()
    return jsonify(record.to_dict()), 201


@api_blueprint.route('/record/<int:record_id>', methods=['PUT'])
def update_record(record_id):
    record = Money.query.get_or_404(record_id)
    payload = request.get_json(silent=True) or {}
    record_type = payload.get('type')
    amount = payload.get('amount')
    date_value = payload.get('date')

    if record_type is not None and record_type not in {'income', 'outcome'}:
        return jsonify({'error': 'Type must be income or outcome.'}), 400

    if amount is not None:
        try:
            amount = int(amount)
        except (TypeError, ValueError):
            return jsonify({'error': 'Amount must be an integer.'}), 400
        if amount < 0:
            return jsonify({'error': 'Amount must be zero or greater.'}), 400

    if record_type == 'income':
        record.income = amount if amount is not None else record.income
        record.outcome = 0
    elif record_type == 'outcome':
        record.outcome = amount if amount is not None else record.outcome
        record.income = 0
    elif amount is not None:
        if record.income:
            record.income = amount
        else:
            record.outcome = amount

    if date_value is not None:
        try:
            record.date = datetime.strptime(date_value, '%Y-%m-%d')
        except (TypeError, ValueError):
            return jsonify({'error': 'Date must be in YYYY-MM-DD format.'}), 400

    if record.income == 0 and record.outcome == 0:
        return jsonify({'error': 'A record must contain income or outcome.'}), 400

    record.save()
    return jsonify(record.to_dict())


@api_blueprint.route('/record/<int:record_id>', methods=['DELETE'])
def delete_record(record_id):
    record = Money.query.get_or_404(record_id)
    record.delete()
    return jsonify({'success': True})


@api_blueprint.route('/')
def api_index():
    return jsonify([data.to_dict() for data in Money.query.all()])

