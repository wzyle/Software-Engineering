# Testing agents report (agent: claude)

## apps/api/src/common/text.ts
Passed 31 / 31, rounds used 1

- Passed: normalizeText and formatNumber: normal inputs lower-cases plain ASCII text
- Passed: normalizeText and formatNumber: normal inputs strips Vietnamese diacritics so Bình Thạnh matches binh thanh
- Passed: normalizeText and formatNumber: normal inputs turns lower-case đ into d
- Passed: normalizeText and formatNumber: normal inputs turns upper-case Đ into lower-case d
- Passed: normalizeText and formatNumber: normal inputs collapses repeated inner whitespace into one space
- Passed: normalizeText and formatNumber: normal inputs trims leading and trailing whitespace
- Passed: normalizeText and formatNumber: normal inputs groups a typical rent with Vietnamese dots
- Passed: normalizeText and formatNumber: normal inputs rounds a fractional number to the nearest whole number
- Passed: normalizeText and formatNumber: normal inputs keeps the minus sign for a negative number
- Passed: normalizeText and formatNumber: boundaries returns an empty string for an empty input
- Passed: normalizeText and formatNumber: boundaries returns an empty string for whitespace-only input
- Passed: normalizeText and formatNumber: boundaries keeps a single character
- Passed: normalizeText and formatNumber: boundaries is unchanged when applied a second time
- Passed: normalizeText and formatNumber: boundaries formats 0 as 0 at a grouping boundary
- Passed: normalizeText and formatNumber: boundaries formats 1 as 1 at a grouping boundary
- Passed: normalizeText and formatNumber: boundaries formats 999 as 999 at a grouping boundary
- Passed: normalizeText and formatNumber: boundaries formats 1000 as 1.000 at a grouping boundary
- Passed: normalizeText and formatNumber: boundaries formats 1001 as 1.001 at a grouping boundary
- Passed: normalizeText and formatNumber: boundaries formats 999999 as 999.999 at a grouping boundary
- Passed: normalizeText and formatNumber: boundaries formats 1000000 as 1.000.000 at a grouping boundary
- Passed: normalizeText and formatNumber: boundaries formats -999 as -999 at a grouping boundary
- Passed: normalizeText and formatNumber: boundaries formats -1000 as -1.000 at a grouping boundary
- Passed: normalizeText and formatNumber: boundaries rounds 0.4 down to 0
- Passed: normalizeText and formatNumber: boundaries rounds 0.5 up to 1
- Passed: normalizeText and formatNumber: boundaries rounds 999.5 up to 1.000 across the grouping boundary
- Passed: normalizeText and formatNumber: boundaries formats negative zero as 0 without a minus sign
- Passed: normalizeText and formatNumber: invalid input throws when normalizeText gets null
- Passed: normalizeText and formatNumber: invalid input throws when normalizeText gets undefined
- Passed: normalizeText and formatNumber: invalid input throws when normalizeText gets a number instead of a string
- Passed: normalizeText and formatNumber: invalid input does not put grouping dots into NaN
- Passed: normalizeText and formatNumber: invalid input does not put grouping dots into Infinity

## apps/api/src/common/concurrency.ts
Passed 13 / 16, rounds used 3

- Passed: mapWithConcurrency: normal inputs returns the mapped results for a list with a limit smaller than the list
- Passed: mapWithConcurrency: normal inputs keeps the input order even when later items finish first
- Passed: mapWithConcurrency: normal inputs never runs more than the limit at the same time
- Passed: mapWithConcurrency: normal inputs passes each item together with its index to the worker
- Passed: mapWithConcurrency: normal inputs works with a limit larger than the list
- Passed: mapWithConcurrency: boundary values returns an empty array and never calls the worker for an empty list
- Passed: mapWithConcurrency: boundary values handles a single item
- Passed: mapWithConcurrency: boundary values with limit 1 (the minimum) runs items strictly one at a time
- Passed: mapWithConcurrency: boundary values with limit equal to the list length runs all items at once
- Passed: mapWithConcurrency: boundary values with limit one below the list length keeps at most that many running
- Passed: mapWithConcurrency: boundary values with limit one above the list length still runs every item once
- Failed: mapWithConcurrency: boundary values with limit 0 (one below the minimum) does not silently skip the work
- Passed: mapWithConcurrency: errors rejects with the worker's error when a worker fails
- Passed: mapWithConcurrency: errors rejects when the only item's worker fails
- Failed: mapWithConcurrency: errors rejects for a negative limit
- Failed: mapWithConcurrency: errors rejects for a NaN limit

## apps/web/src/lib/roomId.ts
Passed 22 / 22, rounds used 1

- Passed: roomId normal cases maps a demo room number given as a string to its 24-char id
- Passed: roomId normal cases maps a demo room number given as a number to its 24-char id
- Passed: roomId normal cases returns an existing Mongo-style id unchanged
- Passed: roomId normal cases lowercases a non-numeric id
- Passed: roomId normal cases recognises a 24-hex string as a room id
- Passed: roomId normal cases reads the room number from the tail of a demo id
- Passed: roomId boundary cases maps the lowest demo number 1
- Passed: roomId boundary cases does not map 0, just below the minimum
- Passed: roomId boundary cases maps the highest demo number 14
- Passed: roomId boundary cases does not map 15, just above the maximum
- Passed: roomId boundary cases returns an empty string unchanged
- Passed: roomId boundary cases maps a zero-padded 4-digit number but not a 5-digit one
- Passed: roomId boundary cases accepts exactly 24 hex characters but not 23 or 25
- Passed: roomId boundary cases rejects an empty string as a room id
- Passed: roomId boundary cases returns 0 as the room number of an empty id
- Passed: roomId boundary cases returns 0 for an id ending in zeros and 1 for an id ending in 1
- Passed: roomId error cases does not map a negative number
- Passed: roomId error cases does not map a decimal number
- Passed: roomId error cases does not map text with spaces around a number
- Passed: roomId error cases rejects non-hex characters as a room id
- Passed: roomId error cases rejects a valid id with surrounding whitespace
- Passed: roomId error cases returns 0 as the room number when the id is not hex
