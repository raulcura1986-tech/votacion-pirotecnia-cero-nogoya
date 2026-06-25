(function () {
  if (window.lucide) {
    window.lucide.createIcons();
  }

  const resetForm = document.querySelector('[data-confirm-reset]');
  if (resetForm) {
    resetForm.addEventListener('submit', function (event) {
      const input = resetForm.querySelector('input[name="confirm_reset"]');
      if (!input || input.value.trim() !== 'BORRAR') {
        return;
      }

      const confirmed = window.confirm('Esta acción borrará todos los votos registrados. ¿Querés continuar?');
      if (!confirmed) {
        event.preventDefault();
      }
    });
  }

  const chartElement = document.getElementById('resultsChart');
  if (!chartElement || !window.Chart) {
    return;
  }

  const results = window.ADMIN_RESULTS || { labels: [], values: [], percentages: [] };
  const hasVotes = results.values.some((value) => Number(value) > 0);
  const dataValues = hasVotes ? results.values : results.labels.map(() => 1);

  new window.Chart(chartElement, {
    type: 'pie',
    data: {
      labels: results.labels,
      datasets: [{
        data: dataValues,
        backgroundColor: ['#0f9f6e', '#d64545', '#c47f17'],
        borderColor: '#ffffff',
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            boxWidth: 14,
            padding: 16,
            color: '#24313f',
            font: {
              size: 13
            }
          }
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              const label = context.label || '';
              const index = context.dataIndex;
              const count = results.values[index] || 0;
              const percentage = results.percentages[index] || 0;
              return `${label}: ${count} votos (${percentage}%)`;
            }
          }
        }
      }
    }
  });
})();
