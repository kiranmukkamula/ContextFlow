
import requests
import json

url = "https://leetcode.com/graphql"

query = """
query questionOfToday {
    activeDailyCodingChallengeQuestion {
        date
        link
        question {
            title
            titleSlug
            difficulty
            content
        }
    }
}
"""

headers = {
    "Content-Type": "application/json",
    "Referer": "https://leetcode.com/",
    "Origin": "https://leetcode.com",
    "User-Agent": "Mozilla/5.0"
}

try:
    response = requests.post(
        url,
        json={"query": query},
        headers=headers,
        timeout=20
    )

    print("HTTP Status:", response.status_code)

    response.raise_for_status()

    result = response.json()

    if "errors" in result:
        print("GraphQL errors:", result["errors"])

    else:
        challenge = result["data"][
            "activeDailyCodingChallengeQuestion"
        ]

        question = challenge["question"]

        print("Date:", challenge["date"])
        print("Title:", question["title"])
        print("Difficulty:", question["difficulty"])
        print("Link:", "https://leetcode.com" + challenge["link"])
        print("Problem:", question["content"])

except requests.exceptions.RequestException as e:
    print("HTTP / Network Error:", e)

except (ValueError, KeyError, TypeError) as e:
    print("Response parsing error:", e)
