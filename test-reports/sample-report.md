# Testing agents report (agent: claude)

## apps/api/src/common/text.ts
Result PASS, passed 25 / 25, rounds used 1

- Passed: text helpers: normal inputs removes Vietnamese diacritics and lower-cases
- Passed: text helpers: normal inputs turns đ and Đ into d
- Passed: text helpers: normal inputs leaves plain lower-case ASCII unchanged
- Passed: text helpers: normal inputs collapses runs of whitespace and trims the ends
- Passed: text helpers: normal inputs formats a million-sized number with dot grouping
- Passed: text helpers: normal inputs formats a four-digit number with one dot
- Passed: text helpers: normal inputs rounds a decimal to the nearest whole number
- Passed: text helpers: normal inputs keeps the minus sign on negative numbers
- Passed: text helpers: boundaries returns an empty string for empty input
- Passed: text helpers: boundaries returns an empty string for whitespace-only input
- Passed: text helpers: boundaries keeps a single character
- Passed: text helpers: boundaries formats zero as 0
- Passed: text helpers: boundaries does not group a 3-digit number (999)
- Passed: text helpers: boundaries starts grouping at 4 digits (1000)
- Passed: text helpers: boundaries does not group at the 3-digit edge below the next group (99999 has 5 digits)
- Passed: text helpers: boundaries groups at 6 digits (100000) and 7 digits (1000000)
- Passed: text helpers: boundaries rounds just below a half down (0.49 -> 0)
- Passed: text helpers: boundaries rounds exactly a half up (0.5 -> 1)
- Passed: text helpers: boundaries rounds just below a thousand up into the next group (999.5 -> 1.000)
- Passed: text helpers: boundaries formats the largest safe integer with dot grouping
- Passed: text helpers: errors throws when normalizeText gets null
- Passed: text helpers: errors throws when normalizeText gets undefined
- Passed: text helpers: errors throws when normalizeText gets a number instead of a string
- Passed: text helpers: errors does not produce a numeric-looking string for NaN
- Passed: text helpers: errors does not produce a numeric-looking string for Infinity

## apps/api/src/common/concurrency.ts
Result FAIL, passed 13 / 16, rounds used 3

- Passed: mapWithConcurrency - normal returns results in input order even when later items finish first
- Passed: mapWithConcurrency - normal passes each item and its index to the worker
- Passed: mapWithConcurrency - normal never runs more than the limit at the same time
- Passed: mapWithConcurrency - normal runs everything in parallel when the limit is larger than the item count
- Passed: mapWithConcurrency - boundary returns an empty array for empty input without calling the worker
- Passed: mapWithConcurrency - boundary handles a single item
- Passed: mapWithConcurrency - boundary runs one at a time when the limit is 1
- Passed: mapWithConcurrency - boundary runs all items together when the limit equals the item count
- Passed: mapWithConcurrency - boundary keeps at most limit (2) running when there is one more item than the limit
- Passed: mapWithConcurrency - boundary returns an empty array for empty input even when the limit is zero
- Passed: mapWithConcurrency - boundary keeps undefined results as real entries, not holes
- Passed: mapWithConcurrency - errors rejects with the worker's error when one call fails
- Passed: mapWithConcurrency - errors rejects when a failing dependency (mocked fetch) fails on the first item
- Failed: mapWithConcurrency - errors rejects instead of returning empty holes when the limit is 0
- Failed: mapWithConcurrency - errors rejects when the limit is negative
- Failed: mapWithConcurrency - errors rejects when the limit is not a number (NaN)

## apps/web/src/lib/roomId.ts
Result FAIL, passed 25 / 26, rounds used 3

- Passed: roomId helpers - normal cases turns a demo room number into a 24-character hex id
- Passed: roomId helpers - normal cases accepts the room number as a numeric string
- Passed: roomId helpers - normal cases returns a real 24-character id unchanged, in lower case
- Passed: roomId helpers - normal cases returns a non-numeric text id unchanged
- Passed: roomId helpers - normal cases recognises a valid id, in either letter case
- Passed: roomId helpers - normal cases rejects text that is not an id
- Passed: roomId helpers - normal cases reads the room number back from a generated id
- Passed: roomId helpers - boundaries converts the lowest valid room number, 1
- Passed: roomId helpers - boundaries converts the highest valid room number, 14
- Passed: roomId helpers - boundaries leaves 0 unchanged (just below the minimum)
- Passed: roomId helpers - boundaries leaves 15 unchanged (just above the maximum)
- Passed: roomId helpers - boundaries treats a four-digit zero-padded number as that room
- Passed: roomId helpers - boundaries leaves a five-digit number unchanged
- Passed: roomId helpers - boundaries leaves an empty string unchanged
- Passed: roomId helpers - boundaries accepts exactly 24 hex characters as an id
- Passed: roomId helpers - boundaries rejects 23 hex characters
- Passed: roomId helpers - boundaries rejects 25 hex characters
- Passed: roomId helpers - boundaries rejects an empty string as an id
- Passed: roomId helpers - boundaries gives room number 0 for an empty id
- Passed: roomId helpers - boundaries gives room number 0 for an id ending in 000000
- Passed: roomId helpers - invalid input leaves a negative number unchanged
- Passed: roomId helpers - invalid input leaves a decimal number unchanged
- Passed: roomId helpers - invalid input leaves NaN as the text 'nan'
- Passed: roomId helpers - invalid input rejects a 24-character text containing a non-hex letter
- Passed: roomId helpers - invalid input rejects an id with surrounding whitespace
- Failed: roomId helpers - invalid input gives room number 0 for text that is not hex
