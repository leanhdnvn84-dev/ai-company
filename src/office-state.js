export function summarizeDepartments(tasks,departments){
  const summary=Object.fromEntries(departments.map(department=>[department.id,{total:0,pending:0,active:0,review:0,completed:0}]));
  for(const task of tasks||[]){
    const row=summary[task.department];
    if(!row)continue;
    row.total++;
    if(task.status==='completed')row.completed++;
    else if(task.status==='review')row.review++;
    else if(task.status==='active')row.active++;
    else row.pending++;
  }
  return summary;
}

export function officeTotals(tasks){
  const rows=tasks||[];
  return {
    total:rows.length,
    active:rows.filter(task=>task.status==='active').length,
    review:rows.filter(task=>task.status==='review').length,
    pending:rows.filter(task=>!['active','review','completed'].includes(task.status)).length,
    completed:rows.filter(task=>task.status==='completed').length
  };
}
