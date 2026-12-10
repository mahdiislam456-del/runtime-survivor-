import heapq
import json
import sys
from itertools import count, product
from typing import Dict, List, Optional, Set


def find_next_cell(
    start_cell: int,
    goal_cell: int,
    columns: int,
    rows: int,
    blocked_cells: Set[int],
    vertical_only: bool = False,
) -> Optional[int]:
    if start_cell == goal_cell:
        return goal_cell

    goal_row, goal_column = divmod(goal_cell, columns)

    def heuristic(cell: int) -> int:
        row, column = divmod(cell, columns)
        return abs(row - goal_row) + abs(column - goal_column)

    distances = [float("inf")] * (columns * rows)
    parents = [-1] * (columns * rows)
    sequence = count()
    frontier = [(heuristic(start_cell), next(sequence), 0, start_cell)]
    distances[start_cell] = 0

    while frontier:
        _, _, distance, cell = heapq.heappop(frontier)
        if distance != distances[cell]:
            continue
        if cell == goal_cell:
            break

        row, column = divmod(cell, columns)
        neighbors = (
            (cell - columns if row > 0 else -1, cell + columns if row + 1 < rows else -1)
            if vertical_only
            else (
                cell - columns if row > 0 else -1,
                cell + columns if row + 1 < rows else -1,
                cell - 1 if column > 0 else -1,
                cell + 1 if column + 1 < columns else -1,
            )
        )

        for neighbor in neighbors:
            if neighbor < 0 or (neighbor in blocked_cells and neighbor != goal_cell):
                continue
            next_distance = distance + 1
            if next_distance >= distances[neighbor]:
                continue
            distances[neighbor] = next_distance
            parents[neighbor] = cell
            heapq.heappush(
                frontier,
                (
                    next_distance + heuristic(neighbor),
                    next(sequence),
                    next_distance,
                    neighbor,
                ),
            )

    if parents[goal_cell] == -1:
        return None

    next_cell = goal_cell
    while parents[next_cell] != start_cell and parents[next_cell] != -1:
        next_cell = parents[next_cell]
    return next_cell if parents[next_cell] == start_cell else None


def choose_minimax_step(
    start_cell: int,
    goal_cell: int,
    threat_cells: List[int],
    columns: int,
    rows: int,
    max_column: int,
    depth: int = 3,
) -> int:
    start_row, start_column = divmod(start_cell, columns)
    threats = sorted(
        set(threat_cells),
        key=lambda cell: abs(cell // columns - start_row) + abs(cell % columns - start_column),
    )[:3]
    threat_positions = tuple(threats)

    def distance(first: int, second: int) -> int:
        return abs(first // columns - second // columns) + abs(first % columns - second % columns)

    def evaluate(robot_cell: int, enemies: tuple[int, ...]) -> float:
        if not enemies:
            return -distance(robot_cell, goal_cell) * 20
        distances = [distance(robot_cell, enemy) for enemy in enemies]
        if min(distances) == 0:
            return -10_000
        return min(distances) * 100 + sum(distances) * 8 - distance(robot_cell, goal_cell) * 5

    def robot_moves(robot_cell: int, enemies: tuple[int, ...]) -> list[int]:
        row, column = divmod(robot_cell, columns)
        candidates = [robot_cell]
        if row > 0:
            candidates.append(robot_cell - columns)
        if row + 1 < rows:
            candidates.append(robot_cell + columns)
        if column > 0:
            candidates.append(robot_cell - 1)
        if column < max_column:
            candidates.append(robot_cell + 1)
        occupied = set(enemies)
        return [cell for cell in candidates if cell not in occupied]

    def threat_responses(robot_cell: int, enemies: tuple[int, ...]) -> list[tuple[int, ...]]:
        responses = []
        for enemy in enemies:
            row, column = divmod(enemy, columns)
            current_distance = distance(enemy, robot_cell)
            moves = [enemy]
            for candidate in (
                enemy - columns if row > 0 else -1,
                enemy + columns if row + 1 < rows else -1,
                enemy - 1 if column > 0 else -1,
                enemy + 1 if column + 1 < columns else -1,
            ):
                if candidate >= 0 and distance(candidate, robot_cell) <= current_distance:
                    moves.append(candidate)
            responses.append(tuple(moves))
        return [tuple(response) for response in product(*responses)] if responses else [()]

    def search(
        robot_cell: int,
        enemies: tuple[int, ...],
        remaining_depth: int,
        maximizing: bool,
        alpha: float,
        beta: float,
    ) -> float:
        if remaining_depth == 0 or not enemies:
            return evaluate(robot_cell, enemies)

        if maximizing:
            best = float("-inf")
            for next_robot_cell in robot_moves(robot_cell, enemies):
                best = max(
                    best,
                    search(next_robot_cell, enemies, remaining_depth - 1, False, alpha, beta),
                )
                alpha = max(alpha, best)
                if beta <= alpha:
                    break
            return best

        best = float("inf")
        for next_enemies in threat_responses(robot_cell, enemies):
            best = min(
                best,
                search(robot_cell, next_enemies, remaining_depth - 1, True, alpha, beta),
            )
            beta = min(beta, best)
            if beta <= alpha:
                break
        return best

    best_cell = start_cell
    best_score = float("-inf")
    for next_cell in robot_moves(start_cell, threat_positions):
        score = search(next_cell, threat_positions, depth, False, float("-inf"), float("inf"))
        if score > best_score:
            best_score = score
            best_cell = next_cell
    return best_cell


def run(payload: Dict) -> Dict:
    columns = payload["columns"]
    rows = payload["rows"]
    results = []

    for path in payload.get("paths", []):
        next_cell = find_next_cell(
            path["startCell"],
            path["goalCell"],
            columns,
            rows,
            set(path["blockedCells"]),
            path["verticalOnly"],
        )
        results.append({"id": path["id"], "nextCell": next_cell})

    response: Dict[str, object] = {"paths": results}
    if "autopilot" in payload:
        autopilot = payload["autopilot"]
        response["autopilot"] = {
            "nextCell": choose_minimax_step(
                autopilot["startCell"],
                autopilot["goalCell"],
                autopilot["threatCells"],
                columns,
                rows,
                autopilot["maxColumn"],
            )
        }
    return response


if __name__ == "__main__":
    try:
        print(json.dumps(run(json.load(sys.stdin))))
    except (KeyError, TypeError, ValueError) as error:
        print(f"Invalid A* request: {error}", file=sys.stderr)
        sys.exit(1)
