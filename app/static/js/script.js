$(document).ready(function() {
    const today = new Date();
    const defaultMonth = today.toISOString().slice(0, 7);
    const defaultDate = today.toISOString().slice(0, 10);

    const chartCanvas = document.getElementById('canvas');
    const total_income = document.getElementById('total_income');
    const total_outcome = document.getElementById('total_outcome');
    const avg_income = document.getElementById('avg_income');
    const avg_outcome = document.getElementById('avg_outcome');
    const notification = document.getElementById('notification');

    const recordList = $('#record-list');
    const emptyState = $('#empty-state');
    const monthPicker = $('#month-picker');
    const yearPicker = $('#year-picker');
    const recordDate = $('#record-date');
    const recordType = $('#record-type');
    const amountField = $('#amount');
    const addRecordButton = $('#add-record');
    const refreshButton = $('#showb');
    const themeToggle = $('#theme-toggle');
    const viewModeButtons = $('.mode-btn');
    const monthlyPanel = $('.monthly-panel');
    const yearlyPanel = $('.yearly-panel');

    const defaultYear = today.getFullYear();

    monthPicker.val(defaultMonth);
    yearPicker.val(defaultYear);
    recordDate.val(defaultDate);
    applyTheme(localStorage.getItem('theme') || 'light');
    setViewMode('monthly');

    function applyTheme(theme) {
        if (theme === 'dark') {
            document.body.classList.add('theme-dark');
            themeToggle.text('Light theme');
        } else {
            document.body.classList.remove('theme-dark');
            themeToggle.text('Dark theme');
        }
        localStorage.setItem('theme', theme);
    }

    function toggleTheme() {
        applyTheme(document.body.classList.contains('theme-dark') ? 'light' : 'dark');
    }

    function setViewMode(mode) {
        viewModeButtons.removeClass('active');
        $(`.mode-btn[data-view="${mode}"]`).addClass('active');
        if (mode === 'yearly') {
            monthlyPanel.addClass('hidden');
            yearlyPanel.removeClass('hidden');
        } else {
            monthlyPanel.removeClass('hidden');
            yearlyPanel.addClass('hidden');
        }
    }

    const dataChart = {
        labels: [],
        datasets: [
            {
                label: 'Income',
                fill: false,
                data: [],
                borderColor: 'rgb(75, 192, 192)',
                backgroundColor: 'rgba(75, 192, 192, 0.15)',
                tension: 0.3,
                pointRadius: 4,
                pointHoverRadius: 6
            },
            {
                label: 'Outcome',
                fill: false,
                data: [],
                borderColor: 'rgb(220,20,60)',
                backgroundColor: 'rgba(220,20,60,0.15)',
                tension: 0.3,
                pointRadius: 4,
                pointHoverRadius: 6
            }
        ]
    };

    const config = {
        type: 'line',
        data: dataChart,
        options: {
            responsive: true,
            plugins: {
                legend: {
                    labels: {
                        boxWidth: 12,
                        padding: 16,
                        color: '#22303c'
                    }
                },
                title: {
                    display: true,
                    text: 'Income vs Outcome',
                    padding: {
                        top: 10,
                        bottom: 10
                    },
                    color: '#22303c',
                    font: {
                        size: 16,
                        weight: '600'
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        display: false
                    },
                    ticks: {
                        color: '#5f6d7a'
                    }
                },
                y: {
                    ticks: {
                        color: '#5f6d7a',
                        beginAtZero: true
                    },
                    grid: {
                        color: 'rgba(200, 210, 220, 0.45)'
                    }
                }
            }
        }
    };

    const chart = new Chart(chartCanvas.getContext('2d'), config);

    function showMessage(message, type = 'success') {
        notification.textContent = message;
        notification.className = `notification show ${type}`;
        setTimeout(() => {
            notification.className = 'notification';
        }, 3500);
    }

    function getFilters() {
        const mode = $('.mode-btn.active').data('view') || 'monthly';
        const year = parseInt(yearPicker.val(), 10) || defaultYear;
        const month = mode === 'monthly' ? parseInt(monthPicker.val().split('-')[1], 10) : null;
        return { viewMode: mode, month, year };
    }

    function resetChart() {
        dataChart.labels.length = 0;
        dataChart.datasets[0].data.length = 0;
        dataChart.datasets[1].data.length = 0;
        chart.update();
    }

    async function loadData(viewMode, month, year) {
        const endpoint = viewMode === 'yearly'
            ? `/api/getData?mode=yearly&year=${year}`
            : `/api/getData?month=${month}&year=${year}`;
        const response = await fetch(endpoint);
        const json_response = await response.json();
        const json_keys = Object.keys(json_response);

        if (json_keys.length === 0) {
            resetChart();
            return false;
        }

        resetChart();
        let totalInc = 0;
        let totalOut = 0;
        let countInc = 0;
        let countOut = 0;

        json_keys.forEach((key) => {
            const entry = json_response[key];
            dataChart.labels.push(key);
            dataChart.datasets[0].data.push(entry.income || 0);
            dataChart.datasets[1].data.push(entry.outcome || 0);
            totalInc += entry.income || 0;
            totalOut += entry.outcome || 0;
            countInc += entry.inc_data || 0;
            countOut += entry.out_data || 0;
        });

        chart.options.plugins.title.text = viewMode === 'yearly'
            ? `Yearly summary for ${year}`
            : `Daily summary for ${month}/${year}`;
        chart.update();

        return {
            totalInc,
            totalOut,
            avgInc: countInc ? Math.round(totalInc / countInc) : 0,
            avgOut: countOut ? Math.round(totalOut / countOut) : 0
        };
    }

    async function loadRecords(month, year) {
        const route = month === null
            ? `/api/records?year=${year}`
            : `/api/records?month=${month}&year=${year}`;
        const response = await fetch(route);
        if (!response.ok) {
            showMessage('Unable to load records.', 'error');
            return [];
        }
        return await response.json();
    }

    function renderRecordRow(record) {
        return `<tr data-id="${record.id}" data-date="${record.date}" data-type="${record.type}" data-amount="${record.amount}">
            <td>${record.id}</td>
            <td class="record-date">${record.date_display}</td>
            <td class="record-type">${record.type}</td>
            <td class="record-amount">${record.amount}</td>
            <td class="table-actions">
                <button class="edit-btn">Edit</button>
                <button class="delete-btn delete">Delete</button>
            </td>
        </tr>`;
    }

    function displayRecords(records) {
        recordList.empty();
        if (!records.length) {
            emptyState.show();
            return;
        }
        emptyState.hide();
        records.forEach((record) => recordList.append(renderRecordRow(record)));
    }

    async function refreshDashboard() {
        const { viewMode, month, year } = getFilters();
        const summary = await loadData(viewMode, month, year);
        if (!summary) {
            total_income.textContent = 'Total income: 0';
            total_outcome.textContent = 'Total outcome: 0';
            avg_income.textContent = 'Average income: 0';
            avg_outcome.textContent = 'Average outcome: 0';
        } else {
            total_income.textContent = 'Total income: ' + summary.totalInc;
            total_outcome.textContent = 'Total outcome: ' + summary.totalOut;
            avg_income.textContent = 'Average income: ' + summary.avgInc;
            avg_outcome.textContent = 'Average outcome: ' + summary.avgOut;
        }

        const records = await loadRecords(month, year);
        displayRecords(records);
    }

    async function addRecord() {
        const type = recordType.val();
        const amount = parseInt(amountField.val(), 10);
        const dateValue = recordDate.val();

        if (!type) {
            showMessage('Please select a record type.', 'error');
            return;
        }
        if (!amount || isNaN(amount) || amount <= 0) {
            showMessage('Enter a valid amount greater than zero.', 'error');
            return;
        }
        if (!dateValue) {
            showMessage('Choose a valid date for this entry.', 'error');
            return;
        }

        const payload = { type, amount, date: dateValue };
        const response = await fetch('/api/record', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const error = await response.json();
            showMessage(error.error || 'Unable to save the record.', 'error');
            return;
        }

        showMessage('Record added successfully.');
        amountField.val('');
        recordDate.val(defaultDate);
        refreshDashboard();
    }

    async function updateRecord(recordId, payload) {
        const response = await fetch(`/api/record/${recordId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const error = await response.json();
            showMessage(error.error || 'Unable to update record.', 'error');
            return false;
        }
        showMessage('Record updated successfully.');
        return true;
    }

    async function deleteRecord(recordId) {
        const response = await fetch(`/api/record/${recordId}`, { method: 'DELETE' });
        if (!response.ok) {
            showMessage('Unable to delete the record.', 'error');
            return;
        }
        showMessage('Record deleted successfully.');
        refreshDashboard();
    }

    recordList.on('click', '.edit-btn', function() {
        const row = $(this).closest('tr');
        const recordId = row.data('id');
        const currentDate = row.data('date');
        const currentType = row.data('type');
        const currentAmount = row.data('amount');

        row.find('.record-date').html(`<input type="date" class="edit-date" value="${currentDate}">`);
        row.find('.record-type').html(`
            <select class="edit-type">
                <option value="income" ${currentType === 'income' ? 'selected' : ''}>Income</option>
                <option value="outcome" ${currentType === 'outcome' ? 'selected' : ''}>Outcome</option>
            </select>
        `);
        row.find('.record-amount').html(`<input type="number" min="0" class="edit-amount" value="${currentAmount}">`);
        row.find('.table-actions').html(`
            <button class="save-btn">Save</button>
            <button class="cancel-btn cancel">Cancel</button>
        `);
    });

    recordList.on('click', '.cancel-btn', function() {
        refreshDashboard();
    });

    recordList.on('click', '.save-btn', async function() {
        const row = $(this).closest('tr');
        const recordId = row.data('id');
        const typeValue = row.find('.edit-type').val();
        const amountValue = parseInt(row.find('.edit-amount').val(), 10);
        const dateValue = row.find('.edit-date').val();

        if (!typeValue || isNaN(amountValue) || amountValue <= 0 || !dateValue) {
            showMessage('Fill out date, type, and a valid amount before saving.', 'error');
            return;
        }

        const success = await updateRecord(recordId, {
            type: typeValue,
            amount: amountValue,
            date: dateValue
        });
        if (success) {
            refreshDashboard();
        }
    });

    recordList.on('click', '.delete-btn', function() {
        const recordId = $(this).closest('tr').data('id');
        deleteRecord(recordId);
    });

    viewModeButtons.on('click', function() {
        setViewMode($(this).data('view'));
        refreshDashboard();
    });

    themeToggle.on('click', toggleTheme);
    addRecordButton.on('click', addRecord);
    refreshButton.on('click', refreshDashboard);

    refreshDashboard();
});
