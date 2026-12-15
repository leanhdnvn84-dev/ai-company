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

// Counts for a shared space (meeting room / operations centre) from its task list.
export function countTasks(rows){
  const out={total:0,pending:0,active:0,review:0,completed:0};
  for(const t of rows||[]){out.total++;if(t.status==='completed')out.completed++;else if(t.status==='review')out.review++;else if(t.status==='active')out.active++;else out.pending++}
  return out;
}

// Corridor graph for people walking around the overview: grid nodes, 4-neighbour edges.
export function corridorGraph(xs,zs){
  const nodes=[];for(const z of zs)for(const x of xs)nodes.push([x,z]);
  const index=(i,j)=>j*xs.length+i,neighbours=nodes.map(()=>[]);
  for(let j=0;j<zs.length;j++)for(let i=0;i<xs.length;i++){if(i+1<xs.length){neighbours[index(i,j)].push(index(i+1,j));neighbours[index(i+1,j)].push(index(i,j))}if(j+1<zs.length){neighbours[index(i,j)].push(index(i,j+1));neighbours[index(i,j+1)].push(index(i,j))}}
  return {nodes,neighbours};
}
// Deterministic next node: avoid turning back unless it is a dead end.
export function nextNode(graph,from,previous,random){
  const options=graph.neighbours[from].filter(n=>n!==previous);
  const pool=options.length?options:graph.neighbours[from];
  return pool[Math.floor(random()*pool.length)%pool.length];
}
