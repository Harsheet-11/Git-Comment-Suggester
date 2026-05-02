import simpleGit from "simple-git";


class GitCommands {
  constructor(repoPath = process.cwd()) {
      this.repoPath = repoPath;
    
      this.git = simpleGit({
      baseDir: repoPath,
      binary: 'git',
      maxConcurrentProcesses: 6,
      trimmed: true,
    });
  }

// find git repo
async isGitRepository() {
    try {
        await this.git.status();
        console.log("It's a git repository!");
    }catch(err) {
        console.log("Not a git repository.");
    }
}

// find staged changes
async getStagedDiff() {
    try {
        const diffStat = await this.git.diff(["--cached", "--stat"]);

        const contentDiff = await this.git.diff(['--cached']);

        return {
            stat: diffStat,
            content: contentDiff,
            success: true
        };

    } catch (err) {
        return {
            stat:'',
            content:'',
            success: false,
            error: err.message
        };
    }
}

// find unstaged change
  async getUnstagedDiff() {
    try {
      const diff = await this.git.diff(['--stat']);
      console.log(diff)
      const contentDiff = await this.git.diff([]);
      
      return {
        stat: diff,
        content: contentDiff,
        success: true
      };
    } catch (err) {
      return {
        stat: '',
        content: '',
        success: false,
        error: err.message
      };
    }
  }

// find current branch 
async getCurrentBranch() {
    try {
      const branchSummary = await this.git.branch();
      return {
        name: branchSummary.current,
        success: true
      };
    } catch (err) {
      return {
        name: 'unknown',
        success: false,
        error: err.message
      };
    }
  }

// find commit history
async getCommitHistoryBasic(options = {}) {
    try {  
      const {
        maxCount = 10,
        branch = 'HEAD',
        format = 'full'
    } = options;
  
      const log = await this.git.log({
        maxCount,
        from:branch,
        '--no-merges': null,
      });

      const commits = log.all.map(commit => ({
        hash:commit.hash,
        message:commit.message,
        author:commit.author_name,
        dat: commit.date,
        title: commit.message.split('\n')[0].trim(),
      }));

      return {
        commits,
        total:commits.length,
        success: true,
      };

      } catch (err) {
        return {
          commits: [],
          total: 0,
          success: false,
          error: err.message,
        }

    }
  }

// find changed files
async getChangedFiles() {
  try {
    const output = await this.git.diff(['--cached', '--name-status']);
    const lines = output.split('\n').filter(line => line.trim() !== ''); // ["M   src/auth.js", "A   src/login.js", "D   src/oldfile.js"]
    console.log('Parsed lines:', lines);

    const files = lines.map(line => {
      const parts = line.split('\t'); // [ { parts: [ 'M', 'file.txt' ] } ]
       const status = parts[0].trim();   //  [ { status: 'M' } ]
       const path = parts[1]?.trim() || '';   // [ { status: 'M', path: 'file.txt' } ]
       const newPath = parts[2]?.trim() || null;  // [ { status: 'M', path: 'file.txt', newPath: null } ]
       return { status, path, newPath };

    });
    const validFiles = files.filter(file => file.path);  // { status: 'A', path: '' } ->  Invalid file, path is empty             { status: 'M', path: 'file1.txt' },
                                                        //  { status: 'M', path: 'file1.txt' },
    
    



    return{
      files: validFiles,
      success: true
    };
  } catch(err) {
    console.log("Error:",err.message);
    return {
      files: [],
      success: false,
      error: err.message
    };
  }
}

// find where repo is hosted
async getRemoteUrl() {
    try {
      const remotes = await this.git.getRemotes(true);
      const origin = remotes.find(r => r.name === 'origin');
      
      return {
        url: origin?.refs?.fetch || 'unknown',
        success: true
      };
    } catch (error) {
      return {
        url: 'unknown',
        success: false
      };
    }
  }


// compare branches
async getDiffBetweenBranches(fromBranch, toBranch = 'main') {
    try {
      const diff = await this.git.diff([
        `${toBranch}...${fromBranch}`,
        '--stat'
      ]);
      
      const contentDiff = await this.git.diff([
        `${toBranch}...${fromBranch}`
      ]);
      
      return {
        stat: diff,
        content: contentDiff,
        success: true
      };
    } catch (error) {
      return {
        stat: '',
        content: '',
        success: false,
        error: error.message
      };
    }
  }
}


// const gitCommands = new GitCommands('../temp');
// gitCommands.getRemoteUrl().then(() => {
  // console.log("Done fetching commits.");
// });

export default GitCommands;