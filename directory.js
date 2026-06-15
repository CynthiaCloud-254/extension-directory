document.addEventListener('DOMContentLoaded', () => {
    // Master State Data Stores
    let directoryData = [];
    let callHistory = JSON.parse(localStorage.getItem('countyCallLogs')) || [];

    // Exact Element Hooks from Your HTML Structure
    const searchBar = document.getElementById('searchBar');
    const directoryList = document.getElementById('directoryList');
    const officeSelector = document.getElementById('officeSelector');
    const departmentBadgeContainer = document.getElementById('departmentBadgeContainer');
    const callLogHistory = document.getElementById('callLogHistory');

    let selectedDepartment = 'ALL';

    // 1. ASYNCHRONOUS INITIALIZATION: Fetch dataset relative to the local server node
    fetch('./directory.json')
        .then(response => {
            if (!response.ok) throw new Error(`Database missing or down. Status: ${response.status}`);
            return response.json();
        })
        .then(data => {
            console.log("[DATA SUCCESS] Loaded database mapping:", data);
            directoryData = data;
            
            // Build dropdown contents based on the file data
            populateOfficeDropdown();
            // Bind original click handlers to your existing HTML static badges
            setupBadgeClickListeners();
            // Perform primary render pass
            applyFilterPipeline();
            renderCallLogs();
        })
        .catch(error => {
            console.error("[CRITICAL ERROR] JSON Parse Failure:", error);
            if (directoryList) {
                directoryList.innerHTML = `<p style="color: #dc2626; padding: 15px; font-weight: 600; text-align: center;">
                    Synchronization Error: Unable to read extension database profiles (${error.message})
                </p>`;
            }
        });

    // 2. BADGE EVENT LINKER: Handles clicks on your custom HTML buttons
    function setupBadgeClickListeners() {
        if (!departmentBadgeContainer) return;
        const badges = departmentBadgeContainer.querySelectorAll('.badge');
        
        badges.forEach(badge => {
            badge.addEventListener('click', () => {
                // Style swapping matching original UI rules
                badges.forEach(b => b.classList.remove('active'));
                badge.classList.add('active');
                
                // Read the custom data attribute from your HTML buttons (ALL, EXECUTIVE, TREASURY)
                selectedDepartment = badge.getAttribute('data-dept').toUpperCase();
                
                // Reset office selector choice back to default upon switching departments
                if (officeSelector) officeSelector.value = 'ALL';
                
                // Repopulate dependent office filtering dropdown
                populateOfficeDropdown();
                applyFilterPipeline();
            });
        });
    }

    // 3. DROPDOWN COMPILER: Dynamically fills choices matching the selected department
    function populateOfficeDropdown() {
        if (!officeSelector) return;
        
        // Filter options depending on department selection context
        const availableOffices = directoryData
            .filter(item => selectedDepartment === 'ALL' || item.department.toUpperCase() === selectedDepartment)
            .map(item => item.office);
            
        const uniqueOffices = [...new Set(availableOffices)];

        // Rebuild select options retaining your default format style
        officeSelector.innerHTML = '<option value="ALL">-- All Offices --</option>';
        uniqueOffices.forEach(office => {
            const opt = document.createElement('option');
            opt.value = office;
            opt.innerText = office;
            officeSelector.appendChild(opt);
        });
    }

    // 4. INTERFACE PIPELINE ENGINE: Handles nested contact looping and search query scanning
    function applyFilterPipeline() {
        if (!directoryList) return;

        const query = searchBar ? searchBar.value.toLowerCase().trim() : '';
        const selectedOffice = officeSelector ? officeSelector.value : 'ALL';

        const filteredRecords = [];

        // Flatten the nested JSON structure by digging inside the "contact" array
        directoryData.forEach(officeBlock => {
            const matchesDept = (selectedDepartment === 'ALL' || officeBlock.department.toUpperCase() === selectedDepartment);
            const matchesOffice = (selectedOffice === 'ALL' || officeBlock.office === selectedOffice);

            if (matchesDept && matchesOffice) {
                officeBlock.contact.forEach(person => {
                    const matchesQuery = (
                        officeBlock.office.toLowerCase().includes(query) ||
                        person.role.toLowerCase().includes(query) ||
                        person.name.toLowerCase().includes(query) ||
                        person.extension.includes(query)
                    );

                    if (matchesQuery) {
                        filteredRecords.push({
                            department: officeBlock.department,
                            office: officeBlock.office,
                            name: person.name,
                            role: person.role,
                            extension: person.extension
                        });
                    }
                });
            }
        });

        renderDirectoryLayout(filteredRecords);
    }

    // 5. DOM CARD RENDERING ENGINE: Generates layout elements inside #directoryList
    function renderDirectoryLayout(records) {
        directoryList.innerHTML = '';

        if (records.length === 0) {
            directoryList.innerHTML = '<p style="color: #64748b; padding: 20px; font-style: italic; text-align: center;">No local records match the current filter.</p>';
            return;
        }

        records.forEach(record => {
            const card = document.createElement('div');
            card.className = 'directory-card'; // Keeps your CSS file mapping active
            card.style.backgroundColor = '#ffffff';
            card.style.border = '1px solid #e2e8f0';
            card.style.borderRadius = '6px';
            card.style.padding = '16px';
            card.style.marginBottom = '12px';
            card.style.boxShadow = '0 1px 2px rgba(0,0,0,0.02)';
            
            // Displays Name if it exists, otherwise displays just the designation
            const displayTitle = record.name ? `<strong>${record.name}</strong> - ${record.role}` : record.role;

            card.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: start;">
                    <div>
                        <h4 style="margin: 0; font-size: 16px; color: #0d3e5c; font-weight: 600;">${record.office}</h4>
                        <p style="margin: 4px 0 0 0; font-size: 13px; color: #475569;">${displayTitle}</p>
                        <span style="font-size: 11px; font-weight: 600; color: #15803d; background-color: #f0fdf4; padding: 2px 6px; border-radius: 4px; display: inline-block; margin-top: 6px; text-transform: uppercase;">
                            ${record.department}
                        </span>
                    </div>
                    <button class="action-dial-trigger" data-ext="${record.extension}" data-role="${record.role}" data-office="${record.office}"
                            style="background-color: #15803d; color: #ffffff; border: none; padding: 8px 14px; font-size: 13px; font-weight: 600; border-radius: 4px; cursor: pointer; transition: background-color 0.2s;">
                         Ext: ${record.extension}
                    </button>
                </div>
            `;
            directoryList.appendChild(card);
        });

        // Event delegation assigning execution routines to triggers
        document.querySelectorAll('.action-dial-trigger').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const trigger = e.currentTarget;
                initiateCall(
                    trigger.getAttribute('data-ext'),
                    trigger.getAttribute('data-role'),
                    trigger.getAttribute('data-office')
                );
            });
        });
    }

    // 6. CTI PROXY BRIDGE EXECUTION: Dispatches triggers via Ethernet cable to phone gateway
    function initiateCall(targetExtension, role, office) {
        console.log(`[MESH COMMAND] Dispatching CTI pulse down line for Ext: ${targetExtension}`);

        fetch('/dial', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ extension: targetExtension })
        }).catch(err => {
            console.warn("Dispatched routing payload down loop link network adapter boundary.");
        });

        // Append log transaction block matrix (East Africa Standard Time)
        const logItem = {
            id: Date.now(),
            office: office,
            role: role,
            ext: targetExtension,
            time: new Date().toLocaleString('en-KE', { timeZone: 'Africa/Nairobi', hour: '2-digit', minute: '2-digit', second: '2-digit' })
        };

        callHistory.unshift(logItem);
        localStorage.setItem('countyCallLogs', JSON.stringify(callHistory));
        renderCallLogs();
    }

    // 7. HISTORICAL ACTIVITY PANEL OUTPUT: Renders records into your #callLogHistory container
    function renderCallLogs() {
        if (!callLogHistory) return;
        callLogHistory.innerHTML = '';

        if (callHistory.length === 0) {
            callLogHistory.innerHTML = '<p style="color: #94a3b8; font-size: 13px; font-style: italic; text-align: center; margin-top: 15px;">No recent dialing activity logged.</p>';
            return;
        }

        callHistory.forEach(log => {
            const item = document.createElement('div');
            item.style.fontSize = '12px';
            item.style.padding = '8px 0';
            item.style.borderBottom = '1px dashed #f1f5f9';
            item.innerHTML = `
                <div style="display: flex; justify-content: space-between; color: #64748b; margin-bottom: 2px;">
                    <span>${log.time}</span>
                    <span style="font-family: monospace; font-weight: bold; color: #0d3e5c; background-color: #f1f5f9; padding: 1px 4px; border-radius: 3px;">${log.ext}</span>
                </div>
                <div style="color: #334155;"><strong>${log.office}</strong> - <span style="color: #475569;">${log.role}</span></div>
            `;
            callLogHistory.appendChild(item);
        });
    }

    // 8. GLOBAL FUNCTION EXPOSURE FOR ORIGINAL LOG CLEANER BUTTON
    window.clearCallHistory = function() {
        if (confirm("Clear local ledger history?")) {
            callHistory = [];
            localStorage.removeItem('countyCallLogs');
            renderCallLogs();
        }
    };

    // Real-time filter listener assignments matching your inputs
    if (searchBar) searchBar.addEventListener('input', applyFilterPipeline);
    if (officeSelector) officeSelector.addEventListener('change', applyFilterPipeline);
});