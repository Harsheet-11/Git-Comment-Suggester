class DiffReader {
  
  parseStatSummary(statOutput) {

    if (!statOutput || statOutput.trim() === '') {
      return {
        filesChanged: 0,
        insertions: 0,
        deletions: 0,
        isEmpty: true
      };
    }
    const summaryLine = statOutput
      .split('\n')
      .find(line => line.includes('changed'));

    if (!summaryLine) {
      return { filesChanged: 0, insertions: 0, deletions: 0, isEmpty: true };
    }

    const filesMatch = summaryLine.match(/(\d+) file[s]? changed/);
    const insertMatch = summaryLine.match(/(\d+) insertion/);
    const deleteMatch = summaryLine.match(/(\d+) deletion/);

    return {
      filesChanged: filesMatch ? parseInt(filesMatch[1]) : 0,
      insertions:   insertMatch ? parseInt(insertMatch[1]) : 0,
      deletions:    deleteMatch ? parseInt(deleteMatch[1]) : 0,
      isEmpty: false,
      raw: summaryLine.trim()
    };
  }

  parseFileList(statOutput) {
    if (!statOutput || statOutput.trim() === '') {
      return [];
    }

    const lines = statOutput.split('\n');
    const files = [];

    for (const line of lines) {
      if (!line.includes('|') || line.includes('changed')) {
        continue;
      }

      const parts = line.split('|');
      if (parts.length !== 2) continue;

      const filePath = parts[0].trim();
      const changePart = parts[1].trim();

      // Count the + and - characters
      const additions = (changePart.match(/\+/g) || []).length;
      const removals  = (changePart.match(/-/g)  || []).length;
      
      // Extract the number at the start of change part
      const totalMatch = changePart.match(/^(\d+)/);
      const totalChanges = totalMatch ? parseInt(totalMatch[1]) : 0;

      files.push({
        path: filePath,
        additions,
        removals,
        totalChanges,

        // Determine if this is a new file (all additions, no removals in context)
        isNew: changePart.includes('Bin') || additions > 0 && removals === 0
      });
    }

    return files;
  }

  parseContentDiff(contentDiff) {
    if (!contentDiff || contentDiff.trim() === '') {
      return [];
    }

    // git diff output starts each file section with "diff --git a/... b/..."
    // We split on that to get individual file sections
    const fileSections = contentDiff
      .split(/(?=^diff --git )/m) 
      .filter(section => section.trim());

    const parsedFiles = [];

    for (const section of fileSections) {
      const parsed = this.parseFileDiffSection(section);
      if (parsed) {
        parsedFiles.push(parsed);
      }
    }

    return parsedFiles;
  }

  parseFileDiffSection(section) {
    const lines = section.split('\n');

    const headerLine = lines[0];
    const fileMatch = headerLine.match(/diff --git a\/(.+) b\/(.+)/);
    
    if (!fileMatch) return null;

    const filePath = fileMatch[2];  
    

    const addedLines = [];
    const removedLines = [];
    const contextLines = [];  

    for (const line of lines) {
      if (line.startsWith('+') && !line.startsWith('+++')) {
        addedLines.push(line.substring(1));    // Remove the + prefix
      } else if (line.startsWith('-') && !line.startsWith('---')) {
        removedLines.push(line.substring(1));  // Remove the - prefix
      } else if (line.startsWith(' ')) {
        contextLines.push(line.substring(1)); // Context lines start with space
      }
    }

    // Detect if this is a new file or deleted file
    const isNewFile    = section.includes('new file mode');
    const isDeletedFile = section.includes('deleted file mode');
    const isBinaryFile  = section.includes('Binary files');

    return {
      path: filePath,
      addedLines,
      removedLines,
      contextLines,
      addedCount: addedLines.length,
      removedCount: removedLines.length,
      isNewFile,
      isDeletedFile,
      isBinaryFile,
      // The raw content is useful for the security scanner later
      rawContent: addedLines.join('\n'),
    };
  }


  parse(stagedDiff) {
    const { stat, content } = stagedDiff;

    const summary    = this.parseStatSummary(stat);
    const fileList   = this.parseFileList(stat);
    const fileDiffs  = this.parseContentDiff(content);

    // Calculate the overall "size" of the change
    const size = this.categorizeSize(summary.insertions + summary.deletions);

    return {
      summary,
      fileList,
      fileDiffs,
      size,

      allAddedContent: fileDiffs
        .map(f => f.rawContent)
        .join('\n'),

      allFilePaths: fileList.map(f => f.path),
    };
  }


  categorizeSize(totalLines) {
    if (totalLines <= 10)  return 'tiny';    // Typo fix, one-liner
    if (totalLines <= 50)  return 'small';   // Small bug fix or tweak
    if (totalLines <= 200) return 'medium';  // Feature or decent refactor
    if (totalLines <= 500) return 'large';   // Major feature
    return 'huge';                            // Major system change
  }
}

export default DiffReader;


/*

// INPUT

const stagedDiff = {
  stat: `
 src/login.js | 5 ++++-
 src/app.js   | 3 ++-
 2 files changed, 7 insertions(+), 1 deletion(-)
`,
  content: `
diff --git a/src/login.js b/src/login.js
--- a/src/login.js
+++ b/src/login.js
@@ -1,4 +1,5 @@
 function login() {
-  console.log("login");
+  console.log("user login");
+  alert("welcome");
 }

diff --git a/src/app.js b/src/app.js
--- a/src/app.js
+++ b/src/app.js
@@ -2,3 +2,4 @@
 function start() {
   console.log("start");
+  console.log("app initialized");
}
`
};

*/


//OUPUT

/* 
{
  "summary": {
    "filesChanged": 2,
    "insertions": 7,
    "deletions": 1,
    "isEmpty": false,
    "raw": "2 files changed, 7 insertions(+), 1 deletion(-)"
  },
  "fileList": [
    {
      "path": "src/login.js",
      "additions": 4,
      "removals": 1,
      "totalChanges": 5,
      "isNew": true
    },
    {
      "path": "src/app.js",
      "additions": 2,
      "removals": 1,
      "totalChanges": 3,
      "isNew": true
    }
  ],
  "fileDiffs": [
    {
      "path": "src/login.js",
      "addedLines": [
        "  console.log(\"user login\");",
        "  alert(\"welcome\");"
      ],
      "removedLines": [
        "  console.log(\"login\");"
      ],
      "contextLines": [
        "function login() {"
      ],
      "addedCount": 2,
      "removedCount": 1,
      "isNewFile": false,
      "isDeletedFile": false,
      "isBinaryFile": false,
      "rawContent": "  console.log(\"user login\");\n  alert(\"welcome\");"
    },
    {
      "path": "src/app.js",
      "addedLines": [
        "  console.log(\"app initialized\");"
      ],
      "removedLines": [
        "  console.log(\"start\");"
      ],
      "contextLines": [
        "function start() {"
      ],
      "addedCount": 1,
      "removedCount": 1,
      "isNewFile": false,
      "isDeletedFile": false,
      "isBinaryFile": false,
      "rawContent": "  console.log(\"app initialized\");"
    }
  ],
  "size": "small",
  "allAddedContent": "  console.log(\"user login\");\n  alert(\"welcome\");\n  console.log(\"app initialized\");",
  "allFilePaths": [
    "src/login.js",
    "src/app.js"
  ]
}
*/