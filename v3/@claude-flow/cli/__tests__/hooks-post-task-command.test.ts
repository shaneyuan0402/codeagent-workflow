import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CommandContext } from '../src/types.js';

const mocks = vi.hoisted(() => ({
  callMCPTool: vi.fn(),
}));

vi.mock('../src/mcp-client.js', () => ({
  callMCPTool: mocks.callMCPTool,
  MCPClientError: class MCPClientError extends Error {
    constructor(message: string) {
      super(message);
      this.name = 'MCPClientError';
    }
  },
}));

vi.mock('../src/output.js', () => ({
  output: {
    bold: (value: string) => value,
    highlight: (value: string) => value,
    printError: vi.fn(),
    printInfo: vi.fn(),
    printJson: vi.fn(),
    printSuccess: vi.fn(),
    printTable: vi.fn(),
    writeln: vi.fn(),
  },
}));

const { hooksCommand } = await import('../src/commands/hooks.js');
const postTaskCommand = hooksCommand.subcommands?.find((command) => command.name === 'post-task');

if (!postTaskCommand) {
  throw new Error('post-task command not found');
}

function context(flags: Record<string, unknown>): CommandContext {
  return {
    args: [],
    flags: { _: [], ...flags },
    cwd: process.cwd(),
    interactive: false,
  };
}

beforeEach(() => {
  mocks.callMCPTool.mockReset();
  mocks.callMCPTool.mockResolvedValue({
    taskId: 'task-2785',
    success: true,
    duration: 10,
    learningUpdates: {
      patternsUpdated: 1,
      newPatterns: 1,
      trajectoryId: 'trajectory-2785',
    },
  });
});

describe('hooks post-task command', () => {
  it('declares a long-only task description option', () => {
    expect(postTaskCommand.options).toContainEqual(expect.objectContaining({
      name: 'task',
      type: 'string',
      required: false,
    }));
    expect(postTaskCommand.options?.find((option) => option.name === 'task')?.short).toBeUndefined();
  });

  it('forwards the task description to hooks_post-task unchanged', async () => {
    const result = await postTaskCommand.action!(context({
      taskId: 'task-2785',
      task: 'test routing outcome',
      success: true,
      agent: 'tester',
      quality: 0.9,
    }));

    expect(result.success).toBe(true);
    expect(mocks.callMCPTool).toHaveBeenCalledWith(
      'hooks_post-task',
      expect.objectContaining({
        taskId: 'task-2785',
        task: 'test routing outcome',
        success: true,
        agent: 'tester',
        quality: 0.9,
      }),
    );
  });

  it('keeps task optional for existing callers', async () => {
    const result = await postTaskCommand.action!(context({
      taskId: 'task-legacy',
      success: true,
    }));

    expect(result.success).toBe(true);
    expect(mocks.callMCPTool).toHaveBeenCalledWith(
      'hooks_post-task',
      expect.objectContaining({
        taskId: 'task-legacy',
        task: undefined,
      }),
    );
  });
});
