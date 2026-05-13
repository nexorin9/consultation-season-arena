/**
 * English translations - Consultation Season Arena
 */

/**
 * English interface translations
 */
export const en = {
  // Application name
  app: {
    name: 'Consultation Season Arena',
    description: 'Models multi-department consultation wait time distributions as a multi-player game',
  },

  // CLI commands
  cli: {
    simulate: {
      name: 'simulate',
      description: 'Run consultation wait time game simulation',
      options: {
        departments: 'Number of departments',
        requests: 'Number of consultation requests',
        speed: 'Simulation speed (minutes/second)',
        maxTime: 'Maximum simulation time (minutes)',
        output: 'Output file path',
        noColor: 'Disable color output',
      },
    },
    season: {
      name: 'season',
      description: 'Manage consultation seasons',
      actions: {
        create: 'Create new season',
        list: 'List seasons',
        view: 'View season details',
        reset: 'Reset season',
      },
      options: {
        name: 'Season name',
        id: 'Season ID',
      },
    },
    load: {
      name: 'load',
      description: 'Import data from file',
      options: {
        type: 'Data type: departments, requests, responses, auto',
      },
    },
    export: {
      name: 'export',
      description: 'Export simulation results',
      options: {
        format: 'Format: csv, json',
        season: 'Season ID',
      },
    },
    standings: {
      name: 'standings',
      description: 'Display season standings',
      options: {
        season: 'Season ID',
        top: 'Show top N',
      },
    },
    clean: {
      name: 'clean',
      description: 'Clean duplicate and invalid records',
      options: {
        duplicates: 'Remove duplicate records',
        incomplete: 'Remove incomplete records',
      },
    },
    api: {
      name: 'api',
      description: 'Start REST API server',
      options: {
        port: 'Port number',
        host: 'Host address',
      },
    },
  },

  // Simulation related
  simulation: {
    title: 'Consultation Wait Time Game Simulation',
    progress: 'Progress',
    config: 'Simulation config',
    speed: 'Speed',
    maxTime: 'Max time',
    running: 'Running simulation...',
    completed: 'Simulation completed',
    stats: {
      totalRequests: 'Total requests',
      completedRequests: 'Completed',
      avgWaitingTime: 'Average waiting time',
      timeoutRate: 'Timeout rate',
    },
    paretoFront: 'Pareto Front',
    paretoPoint: 'Waiting {{waitingTime}} min, Completion {{completionRate}}%',
  },

  // Season related
  season: {
    title: 'Season Management',
    create: 'Season created successfully',
    reset: 'Season reset',
    list: 'Season list',
    noSeasons: 'No seasons yet',
    details: 'Season details',
    standings: 'Standings',
    fields: {
      id: 'ID',
      name: 'Name',
      status: 'Status',
      startDate: 'Start date',
      endDate: 'End date',
    },
    status: {
      active: 'Active',
      completed: 'Completed',
      archived: 'Archived',
    },
  },

  // Standings
  standings: {
    title: 'Standings',
    header: 'Rank  Department       Pts  W   D   L   GD',
    noData: 'No standing data',
    rank: 'Rank',
    dept: 'Department',
    points: 'Pts',
    wins: 'W',
    draws: 'D',
    losses: 'L',
    goalDiff: 'GD',
  },

  // Data import
  data: {
    loading: 'Loading data',
    loadComplete: 'Data loaded',
    departments: 'Departments',
    requests: 'Consultation requests',
    loadFailed: 'Data load failed',
  },

  // Data export
  export: {
    exporting: 'Exporting',
    exportComplete: 'Export complete',
    exportFailed: 'Export failed',
    specifySeason: 'Please specify season ID',
  },

  // Data cleaning
  clean: {
    title: 'Data Cleaning',
    complete: 'Cleaning complete',
    failed: 'Cleaning failed',
    departments: 'Departments',
    requests: 'Requests',
    removed: 'Removed',
    duplicates: 'duplicates',
    incomplete: 'incomplete',
  },

  // API server
  api: {
    title: 'Start API Server',
    port: 'Port',
    host: 'Host',
    endpoints: 'Available endpoints',
    started: 'API server started, press Ctrl+C to stop',
    startFailed: 'API server failed to start',
    methods: {
      health: 'Health check',
      seasons: 'List seasons',
      seasonById: 'Get season by ID',
      standings: 'Get standings',
      simulate: 'Run simulation',
      gantt: 'Get gantt data',
    },
  },

  // Error messages
  errors: {
    unknownAction: 'Unknown action',
    unknownExportType: 'Unknown export type',
    seasonNotFound: 'Season not found',
    specifySeasonId: 'Please specify season ID',
    simulationFailed: 'Simulation failed',
    seasonOperationFailed: 'Season operation failed',
    getStandingsFailed: 'Get standings failed',
  },

  // Labels
  labels: {
    normal: 'Normal',
    urgent: 'Urgent',
    emergent: 'Emergent',
  },

  // Strategy types
  strategies: {
    aggressive: 'Aggressive',
    conservative: 'Conservative',
    balanced: 'Balanced',
  },

  // Request status
  requestStatus: {
    pending: 'Pending',
    assigned: 'Assigned',
    in_progress: 'In Progress',
    completed: 'Completed',
    cancelled: 'Cancelled',
    timeout: 'Timeout',
  },

  // Config parameter descriptions
  config: {
    simulation: 'Simulation parameters',
    gameTheory: 'Game theory parameters',
    seasonRules: 'Season rules',
  },

  // Default config descriptions
  defaults: {
    simulation: {
      speed: '60 minutes/second',
      maxTime: '1440 minutes (24 hours)',
      realTimeOutput: 'Enable real-time output',
    },
    gameTheory: {
      waitingCostPerMinute: 'Waiting cost per minute',
      urgencyMultipliers: 'Urgency multipliers',
      responseReward: 'Response reward',
      timeoutPenalty: 'Timeout penalty',
      completionBonus: 'Completion bonus',
    },
    seasonRules: {
      winPoints: 'Win points',
      drawPoints: 'Draw points',
      lossPoints: 'Loss points',
      goalsForBonus: 'Goals for bonus',
      goalsAgainstPenalty: 'Goals against penalty',
    },
  },

  // Help information
  help: {
    usage: 'Usage',
    commands: 'Available commands',
    examples: 'Examples',
  },

  // Common
  common: {
    yes: 'Yes',
    no: 'No',
    ok: 'OK',
    cancel: 'Cancel',
    error: 'Error',
    success: 'Success',
    warning: 'Warning',
    info: 'Info',
    loading: 'Loading...',
    noData: 'No data',
  },
};

export default en;