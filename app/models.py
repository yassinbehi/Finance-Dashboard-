from flask.globals import session
from flask_sqlalchemy import SQLAlchemy
from datetime import date, datetime 
from sqlalchemy import extract
import time 

db = SQLAlchemy()

DEFAULT_MONTHS = datetime.utcnow().month


class BaseModel:
    def __commit(self):
        db.session.commit()
    
    def save(self):
        db.session.add(self)
        self.__commit()
    
    def delete(self):
        db.session.delete(self)
        self.__commit()
    

class Money(db.Model, BaseModel):
    __tablename__ = 'money'

    id = db.Column(db.Integer, primary_key=True)
    income = db.Column(db.Integer, default=0)
    outcome = db.Column(db.Integer, default=0)
    date = db.Column(db.DateTime, default=datetime.utcnow)

    def __repr__(self):
        return '<income:{}>'.format(self.income)
    
    def to_dict(self) -> dict:
        return {
            'id': self.id,
            'income': self.income,
            'outcome': self.outcome,
            'type': 'income' if self.income else 'outcome',
            'amount': self.income if self.income else self.outcome,
            'date': self.date.strftime('%Y-%m-%d'),
            'date_display': self.date.strftime('%d/%m/%Y')
        }
    
    @classmethod
    def fetch_data(cls, month: int=DEFAULT_MONTHS, year: int=None):
        data = {}
        if year is None:
            year = datetime.utcnow().year

        query = cls.query.filter(
            extract('month', cls.date) == month,
            extract('year', cls.date) == year
        ).all()
        
        for res in query:
            date_format = res.date.strftime('%d/%m/%Y')
            if date_format not in ' '.join(data.keys()):
                data[date_format] = {'income': [], 'outcome': []}
            data[date_format]['income'].append(res.income)
            data[date_format]['outcome'].append(res.outcome)

        for key in data.keys():
            data[key]['inc_data'] = len(data[key]['income'])
            data[key]['out_data'] = len(data[key]['outcome'])

            data[key]['income'] = sum(data[key]['income'])
            data[key]['outcome'] = sum(data[key]['outcome'])

        return data

    @classmethod
    def fetch_yearly(cls, year: int=None):
        if year is None:
            year = datetime.utcnow().year

        months = [
            'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
            'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
        ]
        data = {month_name: {'income': 0, 'outcome': 0, 'inc_data': 0, 'out_data': 0} for month_name in months}

        query = cls.query.filter(extract('year', cls.date) == year).all()
        for res in query:
            month_index = res.date.month - 1
            month_name = months[month_index]
            data[month_name]['income'] += res.income
            data[month_name]['outcome'] += res.outcome
            data[month_name]['inc_data'] += 1 if res.income else 0
            data[month_name]['out_data'] += 1 if res.outcome else 0

        return data