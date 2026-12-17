const usage = {
  list: 'tasks list [--open]',
  show: 'tasks show <id>',
  search: 'tasks search <text>',
  help: 'tasks help',
};

function formatTasks(tasks) {
  if (!tasks.length) return 'No tasks.';
  return tasks.map(task => `${task.done ? '[x]' : '[ ]'} ${task.id} ${task.title}`).join('\n');
}

const commands = {
  list(tasks, [flag]) {
    return formatTasks(flag === '--open' ? tasks.filter(task => !task.done) : tasks);
  },
  show(tasks, [id]) {
    if (!id) throw new Error('Usage: ' + usage.show);
    const task = tasks.find(task => task.id === Number(id));
    if (!task) throw new Error('No task ' + id + '.');
    return `${task.title}\nStatus: ${task.done ? 'done' : 'open'}`;
  },
  search(tasks, [text]) {
    if (!text) throw new Error('Usage: ' + usage.search);
    const wanted = text.toLowerCase();
    return formatTasks(tasks.filter(task => task.title.toLowerCase().includes(wanted)));
  },
  help() {
    return Object.values(usage).join('\n');
  },
};

export function run([name = 'help', ...args], tasks) {
  if (!Object.hasOwn(commands, name)) throw new Error('Unknown command: ' + name);
  return commands[name](tasks, args);
}
