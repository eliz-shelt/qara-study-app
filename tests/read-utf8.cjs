const { readFileSync } = require("fs");

/**
 * Reads a UTF-8 file for the discussion-plan unit test.
 *
 * @param {string} path Path relative to the project root.
 * @returns {string} File contents.
 */
function readUtf8(path) {
  return readFileSync(path, "utf8");
}

module.exports = { readUtf8 };
