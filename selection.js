.pragma library

// Keep the End process target aligned with the visible process list.
// A row matches only when both pid and starttime identify the same instance.

function sameProcessInstance(row, selectedPid, selectedStart) {
    if (!row)
        return false
    if (!(Number(selectedPid) > 0))
        return false
    return Number(row.pid) === Number(selectedPid)
        && Number(row.starttime) === Number(selectedStart)
}

function filterProcessRows(rows, filterText) {
    var list = rows || []
    var needle = String(filterText || "").trim().toLowerCase()
    if (!needle)
        return list
    var out = []
    for (var i = 0; i < list.length; i++) {
        var row = list[i] || {}
        var name = String(row.name || "").toLowerCase()
        var pid = String(row.pid || "")
        if (name.indexOf(needle) >= 0 || pid.indexOf(needle) >= 0)
            out.push(row)
    }
    return out
}

function findSelectedIndex(rows, selectedPid, selectedStart) {
    var list = rows || []
    for (var i = 0; i < list.length; i++) {
        if (sameProcessInstance(list[i], selectedPid, selectedStart))
            return i
    }
    return -1
}

function selectedTargetPresent(rows, selectedPid, selectedStart) {
    return findSelectedIndex(rows, selectedPid, selectedStart) >= 0
}

function reconcileSelection(rows, selectedPid, selectedStart) {
    if (!(Number(selectedPid) > 0)) {
        return {
            selectedPid: -1,
            selectedStart: -1,
            currentIndex: -1,
            present: false,
            cleared: false
        }
    }
    var idx = findSelectedIndex(rows, selectedPid, selectedStart)
    if (idx < 0) {
        return {
            selectedPid: -1,
            selectedStart: -1,
            currentIndex: -1,
            present: false,
            cleared: true
        }
    }
    return {
        selectedPid: selectedPid,
        selectedStart: selectedStart,
        currentIndex: idx,
        present: true,
        cleared: false
    }
}
