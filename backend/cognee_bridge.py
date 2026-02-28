import asyncio
import os
import sys
import json
import cognee
from cognee.api.v1.search import search as cognee_search

# Load API keys from the specific environment file
def load_env(file_path):
    if os.path.exists(file_path):
        with open(file_path, "r") as f:
            for line in f:
                if "=" in line and not line.startswith("#"):
                    k, v = line.strip().split("=", 1)
                    os.environ[k] = v

load_env(os.path.expanduser("~/.openclaw/.env"))

async def ingest_text(text):
    try:
        # Cognee expects data to be added and then cognify to be called
        await cognee.add(text, "swarm_memory")
        await cognee.cognify()
        return {"success": True, "message": "Information cognified."}
    except Exception as e:
        return {"success": False, "error": str(e)}

async def search_memory(query):
    try:
        # Search types: 'SIMILARITY', 'GRAPH', 'SUMMARY'
        results = await cognee_search("SIMILARITY", query_text = query)
        
        # Format results for the swarm
        output = "COGNEE MEMORY RESULTS:
"
        if not results:
            output += "No semantic matches found."
        else:
            for i, res in enumerate(results[:3]):
                output += f"{i+1}. {str(res)}
"
        
        return {"success": True, "output": output}
    except Exception as e:
        return {"success": False, "error": str(e)}

async def main():
    if len(sys.argv) < 2:
        print(json.dumps({"success": False, "error": "No action provided"}))
        return

    action = sys.argv[1]
    
    if action == "ingest":
        text = sys.stdin.read()
        res = await ingest_text(text)
        print(json.dumps(res))
    elif action == "search":
        query = sys.argv[2] if len(sys.argv) > 2 else ""
        res = await search_memory(query)
        print(json.dumps(res))

if __name__ == "__main__":
    asyncio.run(main())
