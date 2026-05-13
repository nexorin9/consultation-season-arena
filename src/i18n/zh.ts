/**
 * 中文翻译 - 会诊等待博弈推演赛季台
 */

/**
 * 中文界面翻译
 */
export const zh = {
  // 应用名称
  app: {
    name: '会诊等待博弈推演赛季台',
    description: '将多科室会诊的等待时间分布建模为多玩家博弈游戏',
  },

  // CLI 命令
  cli: {
    simulate: {
      name: 'simulate',
      description: '运行会诊等待博弈仿真',
      options: {
        departments: '科室数量',
        requests: '会诊请求数量',
        speed: '仿真速度（分钟/秒）',
        maxTime: '最大仿真时间（分钟）',
        output: '输出文件路径',
        noColor: '禁用颜色输出',
      },
    },
    season: {
      name: 'season',
      description: '管理会诊赛季',
      actions: {
        create: '创建新赛季',
        list: '查看赛季列表',
        view: '查看赛季详情',
        reset: '重置赛季',
      },
      options: {
        name: '赛季名称',
        id: '赛季ID',
      },
    },
    load: {
      name: 'load',
      description: '从文件导入数据',
      options: {
        type: '数据类型: departments, requests, responses, auto',
      },
    },
    export: {
      name: 'export',
      description: '导出仿真结果',
      options: {
        format: '格式: csv, json',
        season: '赛季ID',
      },
    },
    standings: {
      name: 'standings',
      description: '显示赛季积分榜',
      options: {
        season: '赛季ID',
        top: '显示前N名',
      },
    },
    clean: {
      name: 'clean',
      description: '清理数据中的重复和无效记录',
      options: {
        duplicates: '删除重复记录',
        incomplete: '删除不完整记录',
      },
    },
    api: {
      name: 'api',
      description: '启动 REST API 服务器',
      options: {
        port: '端口号',
        host: '主机地址',
      },
    },
  },

  // 仿真相关
  simulation: {
    title: '会诊等待博弈仿真',
    progress: '进度',
    config: '仿真配置',
    speed: '速度',
    maxTime: '最大时间',
    running: '正在运行仿真...',
    completed: '仿真完成',
    stats: {
      totalRequests: '总请求数',
      completedRequests: '完成数',
      avgWaitingTime: '平均等待时间',
      timeoutRate: '超时率',
    },
    paretoFront: 'Pareto 前沿',
    paretoPoint: '等待 {{waitingTime}} 分钟, 完成率 {{completionRate}}%',
  },

  // 赛季相关
  season: {
    title: '赛季管理',
    create: '赛季创建成功',
    reset: '赛季已重置',
    list: '赛季列表',
    noSeasons: '暂无赛季',
    details: '赛季详情',
    standings: '积分榜',
    fields: {
      id: 'ID',
      name: '名称',
      status: '状态',
      startDate: '开始日期',
      endDate: '结束日期',
    },
    status: {
      active: '进行中',
      completed: '已结束',
      archived: '已归档',
    },
  },

  // 积分榜
  standings: {
    title: '积分榜',
    header: '排名  科室            积分  胜  平  负  净胜',
    noData: '暂无积分数据',
    rank: '排名',
    dept: '科室',
    points: '积分',
    wins: '胜',
    draws: '平',
    losses: '负',
    goalDiff: '净胜',
  },

  // 数据导入
  data: {
    loading: '正在加载数据',
    loadComplete: '数据加载完成',
    departments: '科室',
    requests: '会诊请求',
    loadFailed: '数据加载失败',
  },

  // 数据导出
  export: {
    exporting: '正在导出',
    exportComplete: '导出完成',
    exportFailed: '导出失败',
    specifySeason: '请先指定赛季ID',
  },

  // 数据清理
  clean: {
    title: '数据清理',
    complete: '清理完成',
    failed: '清理失败',
    departments: '科室',
    requests: '请求',
    removed: '删除',
    duplicates: '重复',
    incomplete: '不完整',
  },

  // API 服务器
  api: {
    title: '启动 API 服务器',
    port: '端口',
    host: '主机',
    endpoints: '可用端点',
    started: 'API 服务器已启动，按 Ctrl+C 停止',
    startFailed: 'API 服务器启动失败',
    methods: {
      health: '健康检查',
      seasons: '查询赛季列表',
      seasonById: '查询单个赛季',
      standings: '查询积分榜',
      simulate: '运行仿真',
      gantt: '获取甘特图数据',
    },
  },

  // 错误信息
  errors: {
    unknownAction: '未知操作',
    unknownExportType: '未知导出类型',
    seasonNotFound: '赛季不存在',
    specifySeasonId: '请指定赛季ID',
    simulationFailed: '仿真失败',
    seasonOperationFailed: '赛季操作失败',
    getStandingsFailed: '获取积分榜失败',
  },

  // 颜色标签
  labels: {
    normal: '普通',
    urgent: '紧急',
    emergent: '危急',
  },

  // 策略类型
  strategies: {
    aggressive: '激进',
    conservative: '保守',
    balanced: '均衡',
  },

  // 请求状态
  requestStatus: {
    pending: '待处理',
    assigned: '已分配',
    in_progress: '进行中',
    completed: '已完成',
    cancelled: '已取消',
    timeout: '已超时',
  },

  // 配置参数说明
  config: {
    simulation: '仿真参数',
    gameTheory: '博弈参数',
    seasonRules: '赛季规则',
  },

  // 默认配置
  defaults: {
    simulation: {
      speed: '60 分钟/秒',
      maxTime: '1440 分钟 (24小时)',
      realTimeOutput: '启用实时输出',
    },
    gameTheory: {
      waitingCostPerMinute: '每分钟等待成本',
      urgencyMultipliers: '紧急程度乘数',
      responseReward: '响应奖励',
      timeoutPenalty: '超时惩罚',
      completionBonus: '完成奖励',
    },
    seasonRules: {
      winPoints: '胜场积分',
      drawPoints: '平局积分',
      lossPoints: '负场积分',
      goalsForBonus: '进球奖励',
      goalsAgainstPenalty: '失球惩罚',
    },
  },

  // 帮助信息
  help: {
    usage: '使用方法',
    commands: '可用命令',
    examples: '使用示例',
  },

  // 通用
  common: {
    yes: '是',
    no: '否',
    ok: '确定',
    cancel: '取消',
    error: '错误',
    success: '成功',
    warning: '警告',
    info: '信息',
    loading: '加载中...',
    noData: '暂无数据',
  },
};

export default zh;