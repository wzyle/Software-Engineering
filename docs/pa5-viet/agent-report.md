# Testing agents report (agent: codex)

## apps/web/src/lib/roomId.ts
Result PASS, passed 18 / 18, rounds used 1

- Passed: Normal maps a numeric room selection to its fixed seed ID
- Passed: Normal reads a string selection as decimal even when the ID ends in a letter
- Passed: Normal accepts leading zeros in a room selection
- Passed: Normal preserves a lowercase ObjectId from outside the sample rooms
- Passed: Normal accepts mixed case hexadecimal IDs and normalizes them to lowercase
- Passed: Normal reads the room number from a hexadecimal seed ID
- Passed: Boundary (BVA) handles empty input without selecting a room
- Passed: Boundary (BVA) maps the first two rooms and leaves zero unmapped
- Passed: Boundary (BVA) maps the last two rooms and leaves the next number unmapped
- Passed: Boundary (BVA) limits padded room selections to four digits
- Passed: Boundary (BVA) requires exactly 24 hexadecimal characters
- Passed: Boundary (BVA) accepts an all-zero ObjectId and decodes zero
- Passed: Boundary (BVA) decodes only the final six hexadecimal digits across a rollover
- Passed: Errors leaves negative and fractional numbers unmapped
- Passed: Errors does not interpret signs, whitespace or scientific notation as room selections
- Passed: Errors rejects non-hexadecimal characters even at the correct length
- Passed: Errors rejects a short room selection as a full ID
- Passed: Errors returns zero when the suffix has no hexadecimal digits

## apps/web/src/services/roomService.ts
Result PASS, passed 30 / 30, rounds used 1

- Passed: Normal saves a new browse search and returns rooms in search order
- Passed: Normal reads the saved search again after a request finishes
- Passed: Normal shares one pending browse request between simultaneous callers
- Passed: Normal returns details with the requested search context
- Passed: Normal loads room details directly without a search
- Passed: Boundary (BVA) rejects a room ID of length 0 without a lookup
- Passed: Boundary (BVA) rejects a room ID of length 1 without a lookup
- Passed: Boundary (BVA) rejects a room ID of length 23 without a lookup
- Passed: Boundary (BVA) rejects a room ID of length 25 without a lookup
- Passed: Boundary (BVA) accepts the 24-digit hexadecimal room ID 000000000000000000000000
- Passed: Boundary (BVA) accepts the 24-digit hexadecimal room ID ffffffffffffffffffffffff
- Passed: Boundary (BVA) accepts the 24-digit hexadecimal room ID FFFFFFFFFFFFFFFFFFFFFFFF
- Passed: Boundary (BVA) starts a new search for an empty saved ID and returns zero rooms for no results
- Passed: Boundary (BVA) does not retry a missing room for an empty search ID
- Passed: Boundary (BVA) propagates HTTP 403 without retrying
- Passed: Boundary (BVA) propagates HTTP 405 without retrying
- Passed: Boundary (BVA) propagates HTTP 409 without retrying
- Passed: Boundary (BVA) propagates HTTP 411 without retrying
- Passed: Errors rejects a non-hexadecimal character "g" in a room ID
- Passed: Errors rejects a non-hexadecimal character "G" in a room ID
- Passed: Errors rejects a non-hexadecimal character "/" in a room ID
- Passed: Errors rejects a non-hexadecimal character ":" in a room ID
- Passed: Errors rejects a non-hexadecimal character " " in a room ID
- Passed: Errors replaces a missing saved search with a new browse search
- Passed: Errors preserves the saved search when the server fails
- Passed: Errors allows a fresh attempt after search creation fails
- Passed: Errors retries without the search when the original link returns 404
- Passed: Errors returns null if the room is still missing without the search
- Passed: Errors reports a rented room without discarding the search and retrying
- Passed: Errors propagates a network failure during the fallback lookup

## apps/web/src/components/layout/navItems.ts
Result PASS, passed 13 / 13, rounds used 1

- Passed: Normal links the three navigation items to their respective pages
- Passed: Normal marks only search as current on the search page
- Passed: Normal keeps search current while viewing a room
- Passed: Normal marks only saved as current even though its path starts with the room prefix
- Passed: Normal marks only compare as current on the comparison page
- Passed: Normal leaves every item inactive on the password page
- Passed: Boundary (BVA) leaves every item inactive for an empty pathname or the site root
- Passed: Boundary (BVA) requires the entire room prefix and a slash before any child segment
- Passed: Boundary (BVA) recognizes children of the longest navigation path without matching longer names
- Passed: Boundary (BVA) leaves an item with zero prefixes inactive even at its destination
- Passed: Errors rejects a relative path and a full URL supplied as a pathname
- Passed: Errors throws when the pathname is null
- Passed: Errors propagates an error when the item cannot supply its route prefixes

## apps/web/src/app/routes.ts
Result PASS, passed 12 / 12, rounds used 1

- Passed: Normal links to the public pages and both listings addresses
- Passed: Normal opens a numeric room directly without a search
- Passed: Normal identifies a search without a source page
- Passed: Normal keeps the sentence alone on a room link
- Passed: Normal keeps chips alone on a comparison link
- Passed: Normal restores the sentence and chips for the requested search without changing the source
- Passed: Boundary (BVA) leaves off the query when the search ID is missing, null or empty
- Passed: Boundary (BVA) keeps a one-character search ID even when the source is empty
- Passed: Boundary (BVA) omits empty fields and preserves single-character values
- Passed: Boundary (BVA) preserves numeric room IDs at and around zero
- Passed: Errors prevents query delimiters in a search ID from injecting fields or a fragment
- Passed: Errors propagates a source read failure instead of returning a partial link

## apps/api/src/modules/auth/password.ts
Result PASS, passed 21 / 21, rounds used 1

- Passed: Normal stores the expected scrypt key and requests a fresh salt for each account
- Passed: Normal preserves accents and spaces in a password
- Passed: Normal rejects a password that differs by one character
- Passed: Boundary (BVA) preserves a password of length 0
- Passed: Boundary (BVA) preserves a password of length 1
- Passed: Boundary (BVA) preserves a password of length 2
- Passed: Boundary (BVA) preserves a password of length 7
- Passed: Boundary (BVA) preserves a password of length 8
- Passed: Boundary (BVA) preserves a password of length 9
- Passed: Boundary (BVA) checks a stored key of 0 bytes
- Passed: Boundary (BVA) checks a stored key of 63 bytes
- Passed: Boundary (BVA) checks a stored key of 64 bytes
- Passed: Boundary (BVA) checks a stored key of 65 bytes
- Passed: Errors still derives a key for an unknown account and denies the login
- Passed: Errors rejects a empty hash
- Passed: Errors rejects a unsupported hash
- Passed: Errors rejects a truncated hash
- Passed: Errors rejects a non-hexadecimal hash
- Passed: Errors propagates a failure to generate a salt
- Passed: Errors propagates a scrypt failure during hashing
- Passed: Errors propagates a scrypt failure during verification

## apps/api/src/modules/rooms/nearby.service.ts
Result PASS, passed 26 / 26, rounds used 1

- Passed: Normal looks up the room without a search and returns places in distance order
- Passed: Normal keeps the closest three in each category even when categories alternate
- Passed: Normal shares one pending lookup and its cached result across rooms at the same location
- Passed: Normal keeps concurrent lookups separate when either coordinate changes
- Passed: Boundary (BVA) caches an empty neighborhood even at zero latitude and longitude
- Passed: Boundary (BVA) from 1 gyms it returns the nearest 1
- Passed: Boundary (BVA) from 2 gyms it returns the nearest 2
- Passed: Boundary (BVA) from 3 gyms it returns the nearest 3
- Passed: Boundary (BVA) from 4 gyms it returns the nearest 3
- Passed: Boundary (BVA) forwards a valid room ID of length 1 unchanged
- Passed: Boundary (BVA) forwards a valid room ID of length 2 unchanged
- Passed: Boundary (BVA) forwards a valid room ID of length 99 unchanged
- Passed: Boundary (BVA) forwards a valid room ID of length 100 unchanged
- Passed: Boundary (BVA) after 0 milliseconds the client has received 1 requests
- Passed: Boundary (BVA) after 1 milliseconds the client has received 1 requests
- Passed: Boundary (BVA) after 3599999 milliseconds the client has received 1 requests
- Passed: Boundary (BVA) after 3600000 milliseconds the client has received 2 requests
- Passed: Boundary (BVA) after 3600001 milliseconds the client has received 2 requests
- Passed: Boundary (BVA) retains 499 and 500 locations and evicts the oldest on insertion 501
- Passed: Errors propagates a rejected room ID of length 0
- Passed: Errors propagates a rejected room ID of length 101
- Passed: Errors preserves the room lookup error even with cached places: Missing
- Passed: Errors preserves the room lookup error even with cached places: Rented
- Passed: Errors preserves the room lookup error even with cached places: Database offline
- Passed: Errors reports an unavailable service when the client is disabled
- Passed: Errors reports a shared failure to both callers and retries successfully
