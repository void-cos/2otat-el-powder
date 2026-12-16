# Our Little Archive

A private friendship memory website built with Python Flask, HTML, CSS, and vanilla JavaScript.

## Features

- Five individual accounts with case-insensitive usernames.
- Hashed passwords with Flask sessions.
- Personalized homepage for each friend.
- Three personal photographs per friend.
- Interactive envelope and handwritten-style letter.
- Shared group photo-card collection with “Next Photo”.
- One persistent music player.
- Responsive dark plum / wine / ivory visual design.

## Run locally

```bash
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python app.py