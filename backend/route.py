"""Web adapter for the Stanford search problems and their unmodified UCS."""
from functools import lru_cache
import json
from math import isfinite
from pathlib import Path
import sys
from time import perf_counter

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'projects/route-planning'))
import mapUtil as maps
import submission as route
from util import SearchProblem, State, UniformCostSearch

PRESETS = [
    dict(title='Gates → Green Library', start='landmark=gates', end='landmark=green_library', waypoints=[]),
    dict(title='Gates → địa điểm ăn uống', start='landmark=gates', end='amenity=food', waypoints=[]),
    dict(title='Gates → AOERC → Bookstore → Rains', start='landmark=gates', end='landmark=rains', waypoints=['landmark=AOERC', 'landmark=bookstore']),
]

@lru_cache(maxsize=1)
def city_map():
    folder = ROOT / 'projects/route-planning/data'
    city = maps.readMap(str(folder / 'stanford.pbf'))
    maps.addLandmarks(city, str(folder / 'stanford-landmarks.json'))
    return city

def point(location):
    city = city_map()
    geo = city.geoLocations[location]
    return dict(id=location, coords=[geo.latitude, geo.longitude], tags=city.tags[location])

@lru_cache(maxsize=1)
def locations():
    city = city_map()
    landmarks = [point(location) for location, tags in city.tags.items() if any(t.startswith('landmark=') for t in tags)]
    tag_set = {tag for tags in city.tags.values() for tag in tags}
    destination_tags = sorted(tag for tag in tag_set if tag.startswith(('landmark=', 'amenity=')))
    return dict(landmarks=landmarks, tags=destination_tags, presets=PRESETS)

@lru_cache(maxsize=1)
def network():
    city = city_map()
    nodes = list(city.geoLocations)
    indices = {name: index for index, name in enumerate(nodes)}
    edges = [[indices[a], indices[b]] for a in nodes for b in city.distances[a] if indices[a] < indices[b]]
    coordinates = [[city.geoLocations[node].latitude, city.geoLocations[node].longitude] for node in nodes]
    return dict(nodes=coordinates, edges=edges)

class Trace(SearchProblem):
    def __init__(self, problem):
        self.problem = problem
        self.expanded = []

    def startState(self):
        return self.problem.startState()

    def isEnd(self, state):
        self.expanded.append(state)
        return self.problem.isEnd(state)

    def actionSuccessorsAndCosts(self, state):
        return self.problem.actionSuccessorsAndCosts(state)

class Grid(SearchProblem):
    directions = [(1, 0), (-1, 0), (0, 1), (0, -1)]

    def __init__(self, m, n):
        self.target = (m, n)

    def startState(self):
        return State((0, 0))

    def isEnd(self, state):
        return state.location == self.target

    def actionSuccessorsAndCosts(self, state):
        x, y = state.location
        return [((x + dx, y + dy), State((x + dx, y + dy)), 1 + max(x, 0)) for dx, dy in self.directions]

def grid_search(m, n):
    start = perf_counter()
    trace = Trace(Grid(m, n))
    ucs = UniformCostSearch()
    ucs.solve(trace)
    return dict(
        path=[(0, 0), *ucs.actions], expanded=[s.location for s in trace.expanded],
        cost=ucs.pathCost, edges=len(ucs.actions), states=ucs.numStatesExplored,
        elapsed_ms=(perf_counter() - start) * 1000,
    )

class ReachableHeuristic:
    """Use zero in disconnected components, avoiding infinity minus infinity."""
    def __init__(self, heuristic):
        self.heuristic = heuristic

    def evaluate(self, state):
        estimate = self.heuristic.evaluate(state)
        return estimate if isfinite(estimate) else 0.0

def search(start, end, waypoints, algorithm, heuristic):
    city = city_map()
    start_id = start if start in city.geoLocations else maps.locationFromTag(start, city)
    if start_id is None:
        raise ValueError('Không tìm thấy điểm xuất phát.')
    waypoint_tags = sorted(set(waypoints))
    problem = (route.WaypointsShortestPathProblem(start_id, waypoint_tags, end, city) if waypoint_tags
               else route.ShortestPathProblem(start_id, end, city))

    began = perf_counter()
    if algorithm == 'astar':
        heuristic_type = route.NoWaypointsHeuristic if heuristic == 'no-waypoints' else route.StraightLineHeuristic
        problem_to_search = route.aStarReduction(problem, ReachableHeuristic(heuristic_type(end, city)))
    else:
        problem_to_search = problem
    trace = Trace(problem_to_search)
    ucs = UniformCostSearch()
    ucs.solve(trace)
    elapsed = (perf_counter() - began) * 1000

    found = ucs.pathCost is not None
    path_ids = [start_id, *ucs.actions] if found else []
    cost = sum(city.distances[a][b] for a, b in zip(path_ids, path_ids[1:])) if found else None
    visited = {}
    mask = 0
    path = []
    for index, label in enumerate(path_ids):
        entry = point(label)
        for bit, tag in enumerate(waypoint_tags):
            if tag in entry['tags']:
                visited.setdefault(tag, index)
                mask |= 1 << bit
        path.append(dict(**entry, mask=format(mask, f'0{max(len(waypoint_tags), 1)}b')))
    valid = bool(path and end in path[-1]['tags'] and len(visited) == len(waypoint_tags))
    return dict(algorithm=algorithm, heuristic=heuristic if algorithm == 'astar' else None,
                found=found, path=path, expanded=[point(s.location)['coords'] for s in trace.expanded],
                cost=cost, edges=max(0, len(path_ids) - 1), states=ucs.numStatesExplored,
                elapsed_ms=elapsed, waypoint_indices=visited, waypoint_tags=waypoint_tags, valid=valid)
