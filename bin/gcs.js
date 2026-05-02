#!/usr/bin/env node 

import { createCLI } from '../src/cli.js';  

'use strict';

// check version

const nodeVersion = process.versions.node;
const majorVersion = parseInt(nodeVersion.split('.')[0]);

if (majorVersion < 18) {
  console.error("Node 18+ required");
  process.exit(1);
}

process.on('uncaughtException', (error) => {
  console.error('\n❌ An unexpected error occurred:');
  console.error('  ', error.message);
  
  if (process.env.GCS_DEBUG === 'true') {
    // Only show full stack trace in debug mode
    console.error('\nStack trace:');
    console.error(error.stack);
  } else {
    console.error('\n  Run with GCS_DEBUG=true for more details.');
  }
  
  process.exit(1);
});


createCLI();