from flask import Flask, jsonify

app = Flask(__name__)

@app.route("/")
def home():
    return jsonify({"message": "NEXUS AI Backend Running"})

@app.route("/api/system")
def system():
    return jsonify({
        "status": "online",
        "apps": [],
        "platform": "cloud"
    })

if __name__ == "__main__":
    app.run()