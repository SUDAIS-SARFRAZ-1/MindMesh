"""
Dependency Graph Validator (DAG)
Detects circular prerequisites in the generated task backlog.
Ensures no Task A depends on Task B which depends on Task A.
"""

from typing import List, Dict, Set, Optional


class DependencyGraph:
    """
    Directed Acyclic Graph for task dependency validation.
    
    Nodes = task titles
    Edges = dependency relationships (A → B means A depends on B)
    
    A valid project plan has no cycles in this graph.
    Cycles indicate contradictory requirements like:
      "Authentication depends on Database"
      "Database depends on Authentication"  ← circular!
    """

    def __init__(self):
        self.graph: Dict[str, Set[str]] = {}

    def add_task(self, task_id: str) -> None:
        """Register a task node in the graph."""
        if task_id not in self.graph:
            self.graph[task_id] = set()

    def add_dependency(self, task_id: str, depends_on: str) -> None:
        """
        Add a dependency edge: task_id depends on depends_on.
        This means depends_on must be completed before task_id.
        """
        if task_id not in self.graph:
            self.graph[task_id] = set()
        if depends_on not in self.graph:
            self.graph[depends_on] = set()
        self.graph[task_id].add(depends_on)

    def has_cycle(self) -> bool:
        """
        Detect cycles using DFS with three-colour marking.
        WHITE (0) = not visited
        GRAY  (1) = currently in the recursion stack
        BLACK (2) = fully processed
        
        A cycle exists if we encounter a GRAY node during DFS.
        """
        color: Dict[str, int] = {node: 0 for node in self.graph}

        def dfs(node: str) -> bool:
            color[node] = 1  # GRAY — mark as in-progress
            for neighbour in self.graph.get(node, set()):
                if color.get(neighbour, 0) == 1:
                    return True  # Back edge found — cycle detected
                if color.get(neighbour, 0) == 0:
                    if dfs(neighbour):
                        return True
            color[node] = 2  # BLACK — fully processed
            return False

        for node in self.graph:
            if color[node] == 0:
                if dfs(node):
                    return True
        return False

    def find_cycles(self) -> List[List[str]]:
        """
        Find and return all cycles in the graph.
        Returns list of cycles (each cycle is a list of node names).
        """
        cycles = []
        visited: Set[str] = set()
        path: List[str] = []
        path_set: Set[str] = set()

        def dfs(node: str):
            visited.add(node)
            path.append(node)
            path_set.add(node)

            for neighbour in self.graph.get(node, set()):
                if neighbour not in visited:
                    dfs(neighbour)
                elif neighbour in path_set:
                    # Found a cycle — extract it from path
                    cycle_start = path.index(neighbour)
                    cycle = path[cycle_start:] + [neighbour]
                    cycles.append(cycle)

            path.pop()
            path_set.discard(node)

        for node in self.graph:
            if node not in visited:
                dfs(node)

        return cycles

    def get_topological_order(self) -> Optional[List[str]]:
        """
        Return tasks in topological order (dependency-safe execution order).
        Returns None if cycle exists.
        
        Topological order = tasks listed so that each task appears
        AFTER all the tasks it depends on.
        """
        if self.has_cycle():
            return None

        visited: Set[str] = set()
        order: List[str] = []

        def dfs(node: str):
            visited.add(node)
            for neighbour in self.graph.get(node, set()):
                if neighbour not in visited:
                    dfs(neighbour)
            order.append(node)

        for node in self.graph:
            if node not in visited:
                dfs(node)

        return list(reversed(order))

    def validate_backlog(self, epics: List[dict]) -> dict:
        """
        Build a dependency graph from the generated backlog and validate it.
        
        Returns:
            {
                "valid": bool,
                "cycle_detected": bool,
                "cycles": [...],
                "topological_order": [...] or None,
                "total_nodes": int,
                "total_edges": int
            }
        """
        # Register all tasks as nodes
        for epic in epics:
            for story in epic.get("user_stories", []):
                for task in story.get("tasks", []):
                    task_id = task.get("title", "").strip()
                    if task_id:
                        self.add_task(task_id)

                        # Add any explicit dependencies
                        for dep in task.get("dependencies", []):
                            dep_id = dep.strip()
                            if dep_id and dep_id != task_id:
                                self.add_dependency(task_id, dep_id)

        total_nodes = len(self.graph)
        total_edges = sum(len(deps) for deps in self.graph.values())

        cycle_detected = self.has_cycle()
        cycles = self.find_cycles() if cycle_detected else []
        topo_order = self.get_topological_order()

        result = {
            "valid": not cycle_detected,
            "cycle_detected": cycle_detected,
            "cycles": cycles,
            "topological_order": topo_order,
            "total_nodes": total_nodes,
            "total_edges": total_edges
        }

        if cycle_detected:
            print(f"[DependencyGraph] CYCLE DETECTED! Cycles: {cycles}")
        else:
            print(
                f"[DependencyGraph] Valid DAG — "
                f"{total_nodes} tasks, {total_edges} dependencies"
            )

        return result