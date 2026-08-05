event_tags = {
    "winter": ["sweater", "heater", "coat", "jacket", "gloves", "scarf", "boots"],
    "summer": ["ice cream", "ac", "fan", "shorts", "t-shirt", "sunglasses", "swimwear"],
    "monsoon": ["umbrella", "raincoat", "boots"],
    "diwali": ["lights", "candles", "sweets", "gift"],
    "christmas": ["tree", "lights", "ornaments", "gift"],
    # Add more as needed
}

def get_tags_for_event(event: str) -> list:
    return event_tags.get(event.lower(), [])

def get_event_names() -> list:
    return list(event_tags.keys())