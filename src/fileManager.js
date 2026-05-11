const fs = require('fs-extra');
const path = require('path');

async function moveTops(top5List) {
  await fs.ensureDir('top5_candidates');
  for (const cv of top5List) {
    await fs.copy(
      path.join('cvs', cv.fileName),
      path.join('top5_candidates', cv.fileName)
    );
  }
}

module.exports = { moveTops };