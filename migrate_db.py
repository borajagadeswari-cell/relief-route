
import sqlite3

def add_column():
    conn = sqlite3.connect('disaster_logistics.db')
    cursor = conn.cursor()
    
    try:
        cursor.execute("ALTER TABLE need ADD COLUMN victim_name VARCHAR(100)")
        print("Column 'victim_name' added successfully.")
        conn.commit()
    except sqlite3.OperationalError as e:
        print(f"Column might already exist or error: {e}")
    finally:
        conn.close()

if __name__ == '__main__':
    add_column()
