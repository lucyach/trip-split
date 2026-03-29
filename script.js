class TripSplitApp {
    constructor() {
        this.expenses = [];
        this.people = [
            'Lucy', 'Lena', 'Maya', 'Amelia', 'William',
            'Mozi', 'Presley', 'Iris', 'Zoe', 'Skye'
        ];
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.updateDisplay();
    }

    setupEventListeners() {
        const form = document.getElementById('expense-form');
        form.addEventListener('submit', (e) => this.handleSubmit(e));
    }

    handleSubmit(e) {
        e.preventDefault();
        
        const formData = new FormData(e.target);
        const title = formData.get('title');
        const payer = formData.get('payer');
        const amount = parseFloat(formData.get('amount'));
        const splitters = formData.getAll('splitters');

        if (splitters.length === 0) {
            alert('Please select at least one person to split the expense');
            return;
        }

        const expense = {
            id: Date.now(),
            title,
            payer,
            amount,
            splitters,
            splitAmount: amount / splitters.length
        };

        this.expenses.push(expense);
        this.updateDisplay();
        e.target.reset();
        
        // Reset checkboxes to all checked
        const checkboxes = document.querySelectorAll('input[name="splitters"]');
        checkboxes.forEach(cb => cb.checked = true);
    }

    updateDisplay() {
        this.displayExpenses();
        this.displayBalances();
        this.displaySettlements();
    }

    displayExpenses() {
        const container = document.getElementById('expenses-container');
        
        if (this.expenses.length === 0) {
            container.innerHTML = '<p class="no-expenses">No expenses added yet.</p>';
            return;
        }

        const expensesHTML = this.expenses.map(expense => `
            <div class="expense-item">
                <h3>${expense.title}</h3>
                <div class="expense-details">
                    <span><strong>Paid by:</strong> ${expense.payer}</span>
                    <span><strong>Total Amount:</strong> $${expense.amount.toFixed(2)}</span>
                    <span><strong>Split between:</strong> ${expense.splitters.length} people</span>
                    <span><strong>Per person:</strong> $${expense.splitAmount.toFixed(2)}</span>
                </div>
                <div class="split-info">
                    <h4>Split Details:</h4>
                    <div class="split-list">
                        ${expense.splitters.map(person => `
                            <div class="split-item">
                                ${person}: $${expense.splitAmount.toFixed(2)}
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `).join('');

        container.innerHTML = expensesHTML;
    }

    calculateDetailedBalances() {
        const details = {};
        
        // Initialize details for all people
        this.people.forEach(person => {
            details[person] = {
                totalPaid: 0,
                totalOwed: 0,
                netBalance: 0
            };
        });

        // Calculate totals
        this.expenses.forEach(expense => {
            // Track what each person paid
            details[expense.payer].totalPaid += expense.amount;
            
            // Track what each splitter owes
            expense.splitters.forEach(person => {
                details[person].totalOwed += expense.splitAmount;
            });
        });

        // Calculate net balance for each person
        this.people.forEach(person => {
            details[person].netBalance = details[person].totalPaid - details[person].totalOwed;
        });

        return details;
    }

    calculateBalances() {
        const balances = {};
        
        // Initialize balances for all people
        this.people.forEach(person => {
            balances[person] = 0;
        });

        // Calculate what each person owes/is owed
        this.expenses.forEach(expense => {
            // The payer gets credit for the full amount
            balances[expense.payer] += expense.amount;
            
            // Each splitter owes their share
            expense.splitters.forEach(person => {
                balances[person] -= expense.splitAmount;
            });
        });

        return balances;
    }

    displayBalances() {
        const container = document.getElementById('balance-container');
        const details = this.calculateDetailedBalances();
        
        if (this.expenses.length === 0) {
            container.innerHTML = '<p class="no-balance">Add expenses to see balance information.</p>';
            return;
        }

        // Filter out people with no activity
        const activeDetails = Object.entries(details).filter(([person, data]) => 
            data.totalPaid > 0.01 || data.totalOwed > 0.01
        );
        
        if (activeDetails.length === 0) {
            container.innerHTML = '<p class="no-balance">No activity yet!</p>';
            return;
        }

        const tableHTML = `
            <table class="balance-table">
                <thead>
                    <tr>
                        <th>Person</th>
                        <th>Total Paid</th>
                        <th>Total Owes</th>
                        <th>Net Balance</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
                    ${activeDetails.map(([person, data]) => `
                        <tr>
                            <td>${person}</td>
                            <td>$${data.totalPaid.toFixed(2)}</td>
                            <td>$${data.totalOwed.toFixed(2)}</td>
                            <td class="${data.netBalance > 0.01 ? 'positive-balance' : data.netBalance < -0.01 ? 'negative-balance' : ''}">
                                $${Math.abs(data.netBalance).toFixed(2)}
                            </td>
                            <td>
                                ${data.netBalance > 0.01 ? 'Should receive' : data.netBalance < -0.01 ? 'Should pay' : 'Even'}
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;

        container.innerHTML = tableHTML;
    }

    calculateOptimalSettlements() {
        // Step 1: Calculate all direct debts (who owes what to whom) with expense tracking
        const debts = {}; // debts[from][to] = {amount: total, expenses: []}
        
        this.expenses.forEach(expense => {
            expense.splitters.forEach(splitter => {
                if (splitter !== expense.payer) {
                    if (!debts[splitter]) {
                        debts[splitter] = {};
                    }
                    if (!debts[splitter][expense.payer]) {
                        debts[splitter][expense.payer] = {
                            amount: 0,
                            expenses: []
                        };
                    }
                    debts[splitter][expense.payer].amount += expense.splitAmount;
                    debts[splitter][expense.payer].expenses.push(expense.title);
                }
            });
        });
        
        // Step 2: Net out mutual debts
        const nettedSettlements = [];
        const processed = new Set();
        
        Object.keys(debts).forEach(person1 => {
            Object.keys(debts[person1]).forEach(person2 => {
                const pairKey1 = `${person1}-${person2}`;
                const pairKey2 = `${person2}-${person1}`;
                
                // Skip if we've already processed this pair
                if (processed.has(pairKey1) || processed.has(pairKey2)) {
                    return;
                }
                
                const person1Debt = debts[person1][person2] || {amount: 0, expenses: []};
                const person2Debt = (debts[person2] && debts[person2][person1]) || {amount: 0, expenses: []};
                
                const person1OwesTo2 = person1Debt.amount;
                const person2OwesTo1 = person2Debt.amount;
                
                // Calculate net amount
                const netAmount = person1OwesTo2 - person2OwesTo1;
                
                if (Math.abs(netAmount) > 0.01) {
                    if (netAmount > 0) {
                        // person1 owes person2 the net amount
                        nettedSettlements.push({
                            from: person1,
                            to: person2,
                            amount: netAmount,
                            originalDebt1: person1OwesTo2,
                            originalDebt2: person2OwesTo1,
                            expenses: person1Debt.expenses,
                            offsetExpenses: person2Debt.expenses
                        });
                    } else {
                        // person2 owes person1 the net amount
                        nettedSettlements.push({
                            from: person2,
                            to: person1,
                            amount: Math.abs(netAmount),
                            originalDebt1: person2OwesTo1,
                            originalDebt2: person1OwesTo2,
                            expenses: person2Debt.expenses,
                            offsetExpenses: person1Debt.expenses
                        });
                    }
                }
                
                processed.add(pairKey1);
                processed.add(pairKey2);
            });
        });
        
        // Step 3: Sort by payer name
        nettedSettlements.sort((a, b) => a.from.localeCompare(b.from));
        
        return nettedSettlements;
    }

    displaySettlements() {
        const container = document.getElementById('settlement-container');
        const settlements = this.calculateOptimalSettlements();
        
        if (settlements.length === 0) {
            const message = this.expenses.length === 0 ? 
                'Add expenses to see settlement suggestions.' : 
                'All debts have been netted out - everyone is even!';
            container.innerHTML = `<p class="no-settlements">${message}</p>`;
            return;
        }

        const settlementsHTML = settlements.map(settlement => {
            let explanationText = '';
            if (settlement.originalDebt2 > 0.01) {
                explanationText = `<br><small style="color: #666; font-style: italic;">Net amount after ${settlement.to} owes ${settlement.from} $${settlement.originalDebt2.toFixed(2)} for: ${settlement.offsetExpenses.join(', ')}</small>`;
            }
            
            return `
                <div class="settlement-item">
                    <div class="settlement-text">
                        <strong>${settlement.from}</strong> should pay <strong>${settlement.to}</strong>
                        <br><small>For: ${settlement.expenses.join(', ')}</small>
                        ${explanationText}
                    </div>
                    <div class="settlement-amount">
                        $${settlement.amount.toFixed(2)}
                    </div>
                </div>
            `;
        }).join('');

        container.innerHTML = settlementsHTML;
    }
}

// Initialize the app when the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new TripSplitApp();
});