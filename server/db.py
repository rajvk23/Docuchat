# from pynamodb.aws_auth import AWS_Credentials
from pynamodb.models import Model
from pynamodb.attributes import (
    UnicodeAttribute,
    NumberAttribute,
)
from dotenv import load_dotenv
import os
import uuid
import json
import sqlite3

load_dotenv()

# Check if AWS DynamoDB credentials are set
use_dynamodb = bool(
    os.getenv('AWS_ACCESS_KEY_ID') and 
    os.getenv('AWS_SECRET_ACCESS_KEY') and 
    os.getenv('REGION_NAME')
)

class Query_details(Model):
    class Meta:
        table_name = "Queries"
        region = os.getenv('REGION_NAME')
        key_schema = [
            {
                "AttributeName": "_id", 
                "KeyType": "HASH",
            }
        ]
    @classmethod
    def json_serialize(cls, model_instance):
        return {
            "_id": model_instance._id,
            "query": model_instance.query,
            "pdf_url": model_instance.pdf_url,
            "answer": model_instance.answer,
        }
    _id = UnicodeAttribute(hash_key=True, default=lambda: str(uuid.uuid4()))
    query = UnicodeAttribute(null=False)
    pdf_url = UnicodeAttribute(null=False)
    answer = UnicodeAttribute(null=False)

# Local SQLite fallback setup
DB_FILE = os.path.join(os.path.dirname(__file__), "queries.db")

def init_sqlite():
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS queries (
            id TEXT PRIMARY KEY,
            query TEXT NOT NULL,
            answer TEXT NOT NULL,
            pdf_url TEXT NOT NULL
        )
    """)
    conn.commit()
    conn.close()

def write_query_sqlite(query, answer, pdf_url):
    init_sqlite()
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    _id = str(uuid.uuid4())
    cursor.execute(
        "INSERT INTO queries (id, query, answer, pdf_url) VALUES (?, ?, ?, ?)",
        (_id, query, answer, pdf_url)
    )
    conn.commit()
    conn.close()

def get_queries_sqlite():
    init_sqlite()
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    cursor.execute("SELECT id, query, answer, pdf_url FROM queries")
    rows = cursor.fetchall()
    conn.close()
    
    results = []
    for row in rows:
        results.append({
            "_id": row[0],
            "query": row[1],
            "answer": row[2],
            "pdf_url": row[3]
        })
    return json.dumps(results)


def write_query(query,answer,pdf_url):
    if use_dynamodb:
        try:
            if not Query_details.exists():
                Query_details.create_table(read_capacity_units=1, write_capacity_units=1,wait=True)

            past_query = Query_details(query=query, answer=answer, pdf_url=pdf_url)
            past_query.save()
            return
        except Exception as e:
            print(f"DynamoDB write failed, falling back to SQLite: {e}")

    write_query_sqlite(query, answer, pdf_url)

def get_queries():
    if use_dynamodb:
        try:
            if not Query_details.exists():
                Query_details.create_table(read_capacity_units=1, write_capacity_units=1,wait=True)
            return json.dumps([Query_details.json_serialize(query) for query in Query_details.scan()])
        except Exception as e:
            print(f"DynamoDB scan failed, falling back to SQLite: {e}")

    return get_queries_sqlite()
